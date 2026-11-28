# API contract (v0, draft)

Source of truth between `backend/`, `dashboard/` and `mobile/`. Agree on it in the first hour,
then change it only additively (see root `AGENTS.md`, rule 3). `shared/` mirrors it in TypeScript.

Base URL: `http://<host>:8787`. JSON everywhere except the photo upload. Errors: any non-2xx with
`{ "error": "human readable message" }`. Timestamps: ISO 8601 strings. Coordinates: WGS84 decimals.

## Endpoints

| Method | Path                         | Used by          | Request                          | Response               |
| ------ | ---------------------------- | ---------------- | -------------------------------- | ---------------------- |
| GET    | `/api/health`                | all              | –                                | `Health`               |
| POST   | `/api/reports`               | mobile (**citizen login**) | multipart, see below    | `SubmitReportResponse`; 401 not logged in, 403 staff account or name not set yet |
| GET    | `/api/reports`               | mobile, dashboard| query: `reporterId`, `verdict`, `issueId`, `limit` (default 50) | `{ reports: Report[] }` newest first |
| GET    | `/api/reports/:id`           | mobile           | –                                | `Report`               |
| GET    | `/api/events`                | dashboard, mobile| query: `types`, `reporterId`; header `Last-Event-ID` | `text/event-stream` of `ServerEvent`, see **Realtime events** |
| GET    | `/api/issues`                | dashboard, mobile| query: `status`, `category`, `limit`, `near=lat,lng`, `radius` (m) | `{ issues: Issue[] }` sorted by `priorityScore` desc |
| GET    | `/api/issues/:id`            | dashboard, mobile| –                                | `{ issue: Issue, reports: Report[] }` |
| POST   | `/api/issues/:id/confirm`    | mobile (**citizen login**) | – (empty body)          | `Issue` (current); 401 not logged in. See **"Ben de gördüm"** |
| POST   | `/api/transcribe`            | mobile (**citizen login**) | multipart: `audio` file (m4a / aac / mp3 / wav / webm, ≤ 10 MB, ≤ 2 min) | `TranscribeResponse`; 401 not logged in, 413 too large, 415 not audio, 502 transcription failed. See **Voice note** |
| PATCH  | `/api/issues/:id`            | dashboard (**staff+**) | `{ "status": IssueStatus }`      | `Issue`; 401 without login, 403 for citizens |
| PATCH  | `/api/issues/:id` (added fields) | dashboard (**staff+**, not department accounts) | `PatchIssueRequest`: any of `status`, `dismissReason`, `severity` (coordinator+), `assignedTo` (coordinator+) | `Issue`; 403 for department accounts. See **Departments** |
| POST   | `/api/issues/:id/department-action` | dashboard (**department accounts**) | `{ action, note? }` | `Issue`; 403 not a department account, 409 not assigned to your department, 400 `cannot_repair` without `note`. See **Departments** |
| GET    | `/api/notifications`         | dashboard (**staff+**) | –                          | `NotificationsResponse` for the caller |
| POST   | `/api/notifications/read`    | dashboard (**staff+**) | `{ ids?: string[] }` (omit = all) | `{ ok: true }` |
| GET    | `/api/stats`                 | dashboard        | –                                | `Stats`                |
| GET    | `/api/reporters/:reporterId` | mobile           | –                                | `ReporterProfile`      |
| POST   | `/api/auth/phone/start`      | mobile           | `{ phone }` (E.164, e.g. `+905321234567`; `0532…` also accepted) | `PhoneStartResponse`; 400 bad number, 429 asked again too soon |
| POST   | `/api/auth/phone/verify`     | mobile           | `{ phone, code }`                | `AuthResponse` (`needsName: true` for a new citizen); creates the citizen on first login. 401 wrong/expired code, 429 too many tries |
| POST   | `/api/auth/login`            | dashboard        | `{ email, password }` (**staff and admins only**) | `AuthResponse`; 401 wrong credentials, 429 after 10 failures |
| POST   | `/api/auth/logout`           | mobile, dashboard| – (bearer token)                 | `{ ok: true }`, revokes that token only |
| GET    | `/api/auth/me`               | mobile, dashboard| – (bearer token)                 | `{ user: User }`       |
| PATCH  | `/api/auth/me`               | mobile, dashboard| `{ displayName? }` or `{ currentPassword, newPassword }` | `{ user }`; a password change returns a new `AuthResponse` and logs out other devices |
| POST   | `/api/push/register`         | mobile (**citizen login**) | `{ expoPushToken }`     | `{ ok: true, reporterId }` (= the account id); 401 not logged in |
| POST   | `/api/push/unregister`       | mobile           | `{ expoPushToken }`              | `{ ok: true }`         |
| GET    | `/api/admin/users`           | dashboard (**admin, coordinator**) | query: `role`  | `{ users: User[] }`: admin sees all dashboard accounts, a coordinator only `staff` |
| POST   | `/api/admin/users`           | dashboard (**admin, coordinator**) | `{ email, password, displayName, role, department? }` | `{ user }` (201). Admin: role `coordinator` or `staff`; coordinator: only `staff`. Never `admin` |
| PATCH  | `/api/admin/users/:id`       | dashboard (**admin, coordinator**) | `{ role?, displayName?, department? }` (`department: null` = plain staff) | `{ user }`. Admin: role `coordinator` ↔ `staff`; coordinator: only a staff member's name. A role change logs that user out |
| POST   | `/api/admin/users/:id/password` | dashboard (**admin, coordinator**) | `{ newPassword }` (≥ 8) | `{ ok: true }`; logs that user out everywhere. Admin: any coordinator/staff; coordinator: only staff |
| GET    | `/api/analytics`             | dashboard (**staff+**) | query: `from`, `to` (YYYY-MM-DD, default last 30 days), `cellM` (hotspot grid, default 300) | `Analytics` |
| GET    | `/api/export/issues.csv`     | dashboard (**staff+**) | query: `status`, `category` | `text/csv` download, sorted by priority |

### `POST /api/reports` (multipart/form-data)

| Field        | Type   | Required | Notes                                      |
| ------------ | ------ | -------- | ------------------------------------------ |
| `photo`      | file   | yes      | JPEG/PNG, resized on device to ~1024 px    |
| `lat`, `lng` | number | yes      | device GPS                                 |
| `reporterId` | string | no       | **ignored**: the report always belongs to the logged-in citizen (`user.id`) |
| `note`       | string | no       | free text from the citizen                 |

The call is **synchronous**: it returns after the pipeline finishes (target < 4 s), so the app can show
the verdict immediately. Slow optional steps (fix preview) run afterwards and update the issue later.
Verification, classification and the duplicate check run in **one** vision call, so `pipeline.stages`
has an `analyze` stage (its `note` includes the duplicate decision) and no separate `dedupe` stage;
the privacy checks add a `privacy` stage afterwards.

## Language

**All human-readable text is Turkish (tr-TR):** `analysis.description`, `analysis.severityRationale`,
`issue.title`, `issue.description`, `message`, stage `note`s, badge labels, `{ error }` messages
and the CSV export. **Ids and enum values stay English** (`pothole`, `in_progress`,
`not_infrastructure`, …): they are keys, never shown to users. To display an enum, use the Turkish
label tables in `shared/` (`CATEGORIES[].tr`, `STATUS_TR`, `SEVERITY_TR`, `REJECT_REASON_TR`).

## Enumerations

```ts
type CategoryId =
  | 'pothole' | 'sidewalk' | 'drainage' | 'streetlight' | 'road_sign'
  | 'fallen_tree' | 'garbage' | 'other'
  | 'public_property';   // added: damaged or vandalised municipal property (benches, playgrounds,
                        // bus shelters, bins, park fences, graffiti on municipal walls…)

type Severity = 1 | 2 | 3 | 4 | 5;          // 1 cosmetic … 5 dangerous to people/vehicles
type IssueStatus = 'open' | 'in_progress' | 'resolved' | 'dismissed';
type ReportVerdict = 'accepted'  // valid, created a new issue
                   | 'merged'    // valid, duplicate of an existing issue
                   | 'rejected'; // failed verification
type RejectReason = 'not_infrastructure' | 'blurry' | 'unsafe_content'
                  | 'not_a_real_photo'   // screenshot, drawing, photo of a screen
                  | 'low_confidence';
```

Category weights for priority (also in `shared/`): pothole 1.0, drainage 0.9, fallen_tree 0.9,
sidewalk 0.8, road_sign 0.8, streetlight 0.7, public_property 0.6, garbage 0.5, other 0.4.
New categories go at the end; existing ids are never renamed.

> **Removed: `graffiti`** (team decision, 2026-11-28). Graffiti now counts as `public_property`.
> The backend converts old `graffiti` data automatically, and never sends `graffiti` again.
> Apps: delete `graffiti` from category lists, labels and filters.

## Objects

```ts
interface GeoPoint { lat: number; lng: number }

interface Analysis {
  isValid: boolean;
  rejectReason?: RejectReason;
  imageQuality: number;        // 0..1
  category: CategoryId;
  categoryConfidence: number;  // 0..1
  severity: Severity;
  severityRationale: string;   // one sentence, shown to staff
  description: string;         // one line, shown to everyone
}

interface PipelineStage {
  stage: 'upload' | 'analyze' | 'dedupe' | 'priority' | 'fix_preview' | string;
  ms: number;
  model?: string;              // fal endpoint / model id used
  costUsd?: number;
  note?: string;               // e.g. "pothole, severity 4" / "matched iss_ab12"
}

interface Report {
  id: string;                  // "rep_…"
  createdAt: string;
  reporterId: string;
  photoUrl: string;            // the PUBLIC photo (faces and plates blurred); "" until photoStatus is "public"
  photoStatus?: PhotoStatus;   // added; absent on older data = "public". See "Privacy: photos on the public map"
  location: GeoPoint;
  note?: string;
  verdict: ReportVerdict;
  analysis: Analysis;
  issueId: string | null;      // null when rejected
  pipeline: { mode: 'fal' | 'mock'; totalMs: number; totalCostUsd: number; stages: PipelineStage[] };
}

type PhotoStatus = 'processing'   // privacy checks still running (seconds)
                 | 'public'       // blurred photo published at photoUrl
                 | 'withheld';    // a check failed or flagged it: kept private, never published

interface TranscribeResponse {
  text: string;                // Turkish transcript, trimmed; "" when nothing was said
  durationSec?: number;
}

interface Issue {
  id: string;                  // "iss_…"
  category: CategoryId;
  status: IssueStatus;
  location: GeoPoint;          // mean of merged reports
  severity: Severity;          // max over merged reports
  reportCount: number;        // photo reports + "Ben de gördüm" confirmations
  confirmCount?: number;       // of which confirmations (0 when absent)
  priorityScore: number;       // 0..100, see below
  priorityBreakdown: { severity: number; reports: number; category: number; age: number };
  title: string;
  description: string;
  coverPhotoUrl: string;       // "" until the first report's photo is public (see photo_ready)
  fixPreviewUrl?: string;      // optional generated "after repair" image
  statusHistory: StatusChange[]; // oldest first; see "Status history and push notifications"
  reportIds: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  // added with departments (see "Departments"):
  assignedTo?: DepartmentId;   // "fen_isleri" | "iski" | "destek_hizmetleri" | "trafik" | "park_bahce" | "temizlik"
  assignedAt?: string;
  returned?: { department: DepartmentId; reason: 'other_department' | 'cannot_repair'; note?: string; at: string };
  dismissReason?: 'private_property' | 'already_fixed' | 'not_municipal' | 'invalid_report';
  aiSeverity?: Severity;       // the AI's value when staff overrode `severity`
  activity?: IssueActivity[];  // staff and department actions, oldest first (shared/: IssueActivity)
}

interface StatusChange {
  from: IssueStatus | null;    // null for the creation entry
  to: IssueStatus;
  at: string;
  by: { id: string; displayName: string } | null;   // null = system (the AI pipeline opened it)
}

interface SubmitReportResponse {
  verdict: ReportVerdict;
  report: Report;
  issue: Issue | null;
  message: string;             // friendly sentence for the citizen
  pointsEarned: number;
}

interface Stats {
  issues: Record<IssueStatus, number>;
  reports: { total: number; accepted: number; merged: number; rejected: number };
  byCategory: Partial<Record<CategoryId, number>>;
  pipeline: { avgMs: number; p95Ms: number; totalCostUsd: number; avgCostUsd: number };
}

interface ReporterProfile {
  reporterId: string;
  displayName?: string;        // set when the reporter is a registered user
  points: number;
  reportsSubmitted: number;
  reportsAccepted: number;
  reportsMerged: number;
  issuesResolved: number;
  badges: { id: string; label: string; emoji: string; description: string }[];
}

interface Health { ok: true; pipelineMode: 'fal' | 'mock'; models: Record<string, string>;
                  features?: string[] }   // added: e.g. ["departments"]

type UserRole = 'citizen' | 'staff' | 'admin'
  | 'coordinator';               // added: "Koordinatör", manages staff accounts

interface User {
  id: string;                  // "usr_…"; a logged-in citizen's reports use this as reporterId
  email: string;               // staff/admin login; "" for citizens (they log in by phone)
  phone?: string;              // citizens: E.164, e.g. "+905321234567"
  displayName: string;
  role: UserRole;
  createdAt: string;
  department?: DepartmentId;   // added: staff only, a department account
}

interface AuthResponse {
  token: string;
  expiresAt: string;
  user: User;
  needsName?: true;            // new citizen: ask for the name next, then PATCH /api/auth/me
}

interface PhoneStartResponse {
  ok: true;
  resendInSec: number;         // wait this long before asking for another code
  devCode?: string;            // only while the backend has no SMS provider (demo): the code itself
}

interface Analytics {
  range: { from: string; to: string };
  timeline: { date: string; reports: number; accepted: number; merged: number; rejected: number;
              issuesOpened: number; issuesResolved: number }[];          // one row per UTC day
  categories: { category: CategoryId; issues: number; open: number; inProgress: number; resolved: number;
                dismissed: number; avgSeverity: number; avgResolveHours: number | null }[];
  resolution: { resolvedCount: number; avgHours: number | null; medianHours: number | null; p90Hours: number | null };
  rejectReasons: Partial<Record<RejectReason, number>>;                  // is the AI gate too strict?
  hotspots: { center: GeoPoint; openIssues: number; avgPriority: number; topCategory: CategoryId }[];
  cellM: number;                                                         // hotspot grid cell size
}
```

## Accounts

One account system, three roles, **two ways to log in**:

- **Citizens (mobile): phone number + SMS code only.** `POST /api/auth/phone/start` sends a 6-digit
  code; `POST /api/auth/phone/verify` checks it and returns an `AuthResponse`. App flow:
  **number → code → name → in.** The first verify creates the citizen with an empty name and
  answers `needsName: true`; the app then asks for the name and sends it with
  `PATCH /api/auth/me { displayName }` (≥ 2 characters). The name is required: until it is set,
  `POST /api/reports` and `POST /api/issues/:id/confirm` with that token answer `403`. Returning
  citizens already have a name (`needsName` absent): number → code → in. Codes are valid 5 minutes,
  allow 5 wrong tries, and a new one can be requested after `resendInSec` (30 s). Citizens have no
  password and no email.
- **Viewing is public, acting needs a citizen login.** Anyone can read issues, the map, stats and
  live events. Creating a report, "Ben de gördüm" and push registration need a logged-in citizen
  whose name is set; there are no anonymous reports (team decision). Staff and admin accounts
  cannot report through the API: they use the dashboard.
- **Dashboard accounts: email + password** via `POST /api/auth/login`, three levels:
  - **Admin** (`admin`, "Yönetici"): exactly **one**, the software owner. Created from the backend's
    `.env` (only if no admin exists yet); nobody can create a second admin or promote to admin.
    Manages coordinators and staff, resets their passwords.
  - **Koordinatör** (`coordinator`, many): municipality managers. Staff rights plus managing staff
    accounts: create them, rename them, reset their passwords.
  - **Personel** (`staff`, many): field staff. Change issue status, analytics, CSV export.

  Nobody signs up for a dashboard account; a password reset or role change logs the account out
  everywhere. A citizen cannot use email login.

> **Removed:** `POST /api/auth/register` (citizen email sign-up). Team decision: citizens use phone login.

> **SMS in the demo:** there is no SMS provider yet, so `phone/start` returns the code as `devCode`
> and the app shows it. With a provider configured, `devCode` disappears and nothing else changes.

Login returns a bearer token (valid 30 days):
send `Authorization: Bearer <token>` on every request. Store it in `SecureStore` (mobile) or
`localStorage` (dashboard); log out with `POST /api/auth/logout` and drop it.

| Who | Can |
| --- | --- |
| anyone (no login) | read issues, issue details, the map, stats, live events, reporter profiles |
| citizen (name set) | the above + report, "Ben de gördüm", push notifications; everything is credited to `user.id` |
| staff (Personel) | change issue status, analytics, CSV export |
| coordinator (Koordinatör) | staff rights + create / rename staff accounts, reset their passwords |
| admin (Yönetici, exactly one) | everything: manage coordinators and staff, reset any of their passwords |

> **Change for the dashboard:** `PATCH /api/issues/:id` now needs a staff or admin token. Until the
> login screen exists, the backend can run with `DISABLE_STAFF_AUTH=true`. Demo accounts after
> `npm run seed`: admin `admin@demo.city`, coordinator `koordinator@demo.city`, staff
> `staff@demo.city`, and one department account per department (`iski@`, `fen@`, `destek@`, `trafik@`,
> `park@`, `temizlik@demo.city`), password `demo12345`;
> citizens log in by phone (`+905550000001` … `+905550000006`, code from `devCode`).

The CSV export is a file download, so fetch it with the token and save the blob (a plain link
cannot send the header).

## Privacy: photos on the public map

Report photos are public (map, issue pages), so the original photo is **never** served. After the
pipeline answers, the backend runs two checks in the background (seconds, off the citizen's wait):

1. **NSFW filter** on the photo. Flagged ⇒ `withheld`.
2. **Face and licence-plate blur**: segment faces and plates, blur those regions, store the blurred copy.

Only when both succeed is the blurred copy published: `report.photoStatus = "public"`, `photoUrl` set,
and for a new issue `coverPhotoUrl` set plus `issue.updated` with `change: "photo_ready"`. If either
check fails or flags the photo, it stays private (`withheld`, `photoUrl` stays ""): the issue itself
is still valid and listed, just without a photo. Fail closed: never publish an unchecked photo.

The submitting app already has the photo locally, so it can show it on the result screen meanwhile.
The pipeline appends a `privacy` stage (ms, models, cost, outcome) to `report.pipeline.stages`.

## Voice note

`POST /api/transcribe` (citizen login, multipart field `audio`) turns a short Turkish voice note into
text for the report's `note` field. The app sends the text with the report as usual; the audio is
not stored. Speech-to-text runs on fal; the response is synchronous (a few seconds).

## "Ben de gördüm" (confirm without a photo)

`POST /api/issues/:id/confirm` (empty body, citizen login required) lets a citizen confirm an issue
they also saw, without taking a photo. The confirmation belongs to the logged-in account; without a
login the answer is `401` (the app disables the button for logged-out users).

- The first confirmation from an account adds 1 to `reportCount` and `confirmCount`, recomputes
  `priorityScore`, and sends `issue.updated` with `change: "confirmed"`.
- Confirming again, or confirming an issue you already reported with a photo, changes nothing and
  still returns 200 with the current issue (safe to retry).
- Only `open` and `in_progress` issues can be confirmed: `409` for `resolved` / `dismissed`,
  `404` for an unknown id, `401` without login, `403` for a staff account or a citizen without a name.
- Confirmers are treated like reporters for push: they get the status notifications.
- Confirmations earn no points (points stay tied to photo reports).

## Status history and push notifications

Staff move an issue with `PATCH /api/issues/:id`: `open` → `in_progress` (İşlemde) → `resolved`
(Çözüldü), or `dismissed` (Geçersiz: staff found the report invalid). Every real change is appended
to `issue.statusHistory` with the staff member and time; sending the current status again changes
nothing. Show the history as a timeline on the issue detail page.

When an issue moves to `in_progress`, `resolved` or `dismissed`, every citizen who reported it gets
an Expo push notification in Turkish, e.g. *"Sorun çözüldü ✅ — Bildirdiğiniz sorun (çukur) çözüldü.
Katkınız için teşekkürler."* (no points: citizens are not shown any). The notification's `data` is
`{ type: 'issue.status', issueId, status }`, so a tap can open that issue.

**Mobile setup:** `npx expo install expo-notifications expo-device`, ask for permission, get the token
with `Notifications.getExpoPushTokenAsync({ projectId })` and send it to `POST /api/push/register`
after login (only logged-in citizens report, so only they get notifications), and call
`POST /api/push/unregister` on logout. Push only works on a real device.

## Departments

Added. A municipality routes each issue to one **department** ("birim"): Fen İşleri, İSKİ, Destek
Hizmetleri, Trafik, Park ve Bahçeler, Temizlik İşleri (`DEPARTMENTS` in `shared/`). Every field below
is optional on `Issue`, so older clients keep working; `GET /api/health` lists `"departments"` in
`features` when the backend supports this section.

- **Department accounts** are `staff` users with `user.department` set (admin or coordinator creates
  them with `POST /api/admin/users { …, role: "staff", department }`). Staff without a department
  keep today's rights.
- **Assign** (coordinator, admin, staff without a department): `PATCH /api/issues/:id
  { assignedTo }`. An `open` issue moves to `in_progress` (with a `statusHistory` entry and the usual
  citizen push). `assignedTo: null` unassigns. The suggested department is
  `CATEGORY_DEPARTMENT[issue.category]`, computed by the client.
- **Department actions** (`POST /api/issues/:id/department-action`, only on issues assigned to the
  caller's department): `resolve` (status → `resolved`), `other_department` ("Başka bir birimin
  sorumluluk alanı", `note` optional) or `cannot_repair` ("Onarılamadı", `note` required). Both
  send-backs unassign the issue, set it back to `open` and store `issue.returned`. Department
  accounts cannot `PATCH` issues (no severity change, no dismiss, no reassigning).
- **Overrides** (coordinator+): `PATCH { severity }` stores the AI's value in `aiSeverity` and
  recomputes the priority; `severity: null` goes back to it. `PATCH { status: "dismissed",
  dismissReason }` records why.
- **Activity**: every action above is appended to `issue.activity` (`IssueActivity`, oldest first,
  with who did it). Together with the reports and `statusHistory` it is the issue's timeline.
- **Notifications** are built from `issue.activity` for the caller: a department gets `assigned` /
  `unassigned` for its own department; everyone else gets `resolved`, `other_department` and
  `cannot_repair` done by departments. Read state is per user (`POST /api/notifications/read`).
- **Realtime**: assignment and department actions publish `issue.updated` with change
  `assignment` (status changes they cause publish `status` too); severity overrides publish
  `severity`. Clients refetch notifications on these events.
- Reads stay public (contract "Accounts"): the dashboard filters a department's worklist on the
  client; the backend enforces who may act.

## Realtime events

The fal pipeline result reaches both apps **live**, without polling. `GET /api/events` is a
[Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events) stream.
Every message has `event:` set to the event `type`, an increasing `id:`, and `data:` holding the
JSON below. The objects are exactly the ones the REST endpoints return, so the same rendering code
works for both.

```ts
type IssueChange = 'created' | 'merged' | 'confirmed' | 'status' | 'fix_preview'
                 | 'photo_ready'    // added: the blurred cover photo was published
                 | 'assignment'     // added: assigned, unassigned, or a department action
                 | 'severity';      // added: staff overrode the severity

type ServerEvent =
  | { type: 'hello'; pipelineMode: 'fal' | 'mock'; serverTime: string }      // first message
  | { type: 'report.created'; report: Report; issue: Issue | null }          // any verdict
  | { type: 'issue.updated'; change: IssueChange; issue: Issue }             // full current issue
  | { type: 'stats.updated'; stats: Stats };                                 // after every change
```

| Event | When | Dashboard uses it for | Mobile uses it for |
| ----- | ---- | --------------------- | ------------------ |
| `report.created` | a report finished the pipeline | live feed; per-stage ms, model and cost (`report.pipeline`) | own report history (filter with `reporterId`) |
| `issue.updated` `created` / `merged` / `confirmed` | new issue, or a duplicate report or a "Ben de gördüm" raised `reportCount` / `priorityScore` | re-rank the worklist, add or move map pins | public map pins |
| `issue.updated` `status` | staff `PATCH`ed the status | keep several open panels in sync | "your pothole is being fixed / was fixed" (+20 bonus via `/api/reporters/:id`) |
| `issue.updated` `photo_ready` | the privacy checks published the blurred photo (`coverPhotoUrl` set) | show the photo | show the photo on the map and issue page |
| `issue.updated` `fix_preview` | the async "after repair" image is ready | show `fixPreviewUrl` | show `fixPreviewUrl` on the result card |
| `stats.updated` | after any of the above | KPI tiles (avg latency, cost per report) | – |

Query parameters (all optional):

- `types=issue.updated,stats.updated`: only these event types (default: all).
- `reporterId=usr_ab12cd34ef`: `report.created` only for this citizen's reports (their `user.id`). Issue and stats events
  stay public, because they power the public map.
- `Last-Event-ID` header (browsers send it automatically on reconnect) or `?lastEventId=`: replays
  missed events from a short in-memory buffer (last 200). After a server restart, refetch over REST.

A `: ping` comment line arrives every 20 s to keep the connection open. Reconnect delay: 3 s.

**Dashboard (browser):**

```ts
const es = new EventSource(`${API}/api/events`);
es.addEventListener('report.created', (e) => onReport(JSON.parse(e.data).report));
es.addEventListener('issue.updated', (e) => upsertIssue(JSON.parse(e.data).issue));
es.addEventListener('stats.updated', (e) => setStats(JSON.parse(e.data).stats));
```

**Mobile (Expo):** React Native has no built-in `EventSource`; use `react-native-sse`
(`npx expo install react-native-sse`), same events:

```ts
import EventSource from 'react-native-sse';
const es = new EventSource(`${API}/api/events?reporterId=${user.id}&types=report.created,issue.updated`);
es.addEventListener('issue.updated' as any, (e: any) => upsertIssue(JSON.parse(e.data).issue));
```

If streaming is not possible (some tunnels buffer it), polling `GET /api/issues` and
`GET /api/reports?reporterId=` every few seconds gives the same data.

## Rules both sides rely on

**Priority score (0–100)**, computed by the backend, explained by the dashboard:

| Part     | Range | Formula                                       |
| -------- | ----- | --------------------------------------------- |
| severity | 0–50  | `(severity - 1) / 4 * 50`                     |
| reports  | 0–25  | `min(25, log10(reportCount) * 25)`            |
| category | 0–15  | `categoryWeight * 15`                         |
| age      | 0–10  | `min(10, days open)`                          |

**Points**: new issue +10, confirmed existing issue (merged) +5, rejected 0, bonus +20 when an issue
you reported is resolved.

## Example: `POST /api/reports` → 200 (merged)

Copy this into fixtures while the backend is not ready.

```json
{
  "verdict": "merged",
  "message": "Teşekkürler! 6 komşunuz da bu sorunu bildirdi. Önceliğini artırdınız.",
  "pointsEarned": 5,
  "report": {
    "id": "rep_7f3a91c2d0",
    "createdAt": "2026-11-28T14:05:12.000Z",
    "reporterId": "dev_4b1e",
    "photoUrl": "https://v3b.fal.media/files/example/pothole.jpg",
    "location": { "lat": 41.0662, "lng": 29.0098 },
    "verdict": "merged",
    "analysis": {
      "isValid": true,
      "imageQuality": 0.86,
      "category": "pothole",
      "categoryConfidence": 0.94,
      "severity": 4,
      "severityRationale": "Sağ şeritte, lastiğe zarar verecek genişlikte derin bir çukur.",
      "description": "İki şeritli caddenin sağ şeridinde büyük bir çukur."
    },
    "issueId": "iss_19c0a7e4b2",
    "pipeline": {
      "mode": "fal",
      "totalMs": 2710,
      "totalCostUsd": 0.0013,
      "stages": [
        { "stage": "upload", "ms": 420 },
        { "stage": "analyze", "ms": 1480, "model": "google/gemini-2.5-flash", "costUsd": 0.0007, "note": "Çukur, şiddet 4" },
        { "stage": "dedupe", "ms": 790, "model": "google/gemini-2.5-flash", "costUsd": 0.0006, "note": "iss_19c0a7e4b2 ile eşleşti (12 m, güven 0.94): Aynı çukur, farklı açıdan." },
        { "stage": "priority", "ms": 1, "note": "78" }
      ]
    }
  },
  "issue": {
    "id": "iss_19c0a7e4b2",
    "category": "pothole",
    "status": "open",
    "location": { "lat": 41.06615, "lng": 29.00988 },
    "severity": 4,
    "reportCount": 7,
    "priorityScore": 78,
    "priorityBreakdown": { "severity": 37.5, "reports": 21.1, "category": 15, "age": 4.2 },
    "title": "Çukur",
    "description": "İki şeritli caddenin sağ şeridinde büyük bir çukur.",
    "coverPhotoUrl": "https://v3b.fal.media/files/example/pothole-first.jpg",
    "reportIds": ["rep_01", "rep_02", "rep_03", "rep_04", "rep_05", "rep_06", "rep_7f3a91c2d0"],
    "createdAt": "2026-11-24T09:12:00.000Z",
    "updatedAt": "2026-11-28T14:05:12.000Z"
  }
}
```

## Example: rejected

```json
{
  "verdict": "rejected",
  "message": "Bu fotoğrafta bir sokak sorunu göremedik. Gün ışığında, daha yakından tekrar deneyin.",
  "pointsEarned": 0,
  "issue": null,
  "report": {
    "id": "rep_aa01b2c3d4",
    "verdict": "rejected",
    "issueId": null,
    "analysis": {
      "isValid": false,
      "rejectReason": "not_infrastructure",
      "imageQuality": 0.9,
      "category": "other",
      "categoryConfidence": 0.2,
      "severity": 1,
      "severityRationale": "",
      "description": "Masada bir tabak yemek."
    },
    "…": "other Report fields as above"
  }
}
```
