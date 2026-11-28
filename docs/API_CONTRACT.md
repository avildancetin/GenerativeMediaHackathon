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
| GET    | `/api/issues`                | dashboard, mobile| query: `status`, `category`, `directorate` (unit ids or `unassigned`), `limit`, `near=lat,lng`, `radius` (m) | `{ issues: Issue[] }` sorted by `priorityScore` desc |
| GET    | `/api/issues/:id`            | dashboard, mobile| –                                | `{ issue: Issue, reports: Report[] }` |
| POST   | `/api/issues/:id/confirm`    | mobile (**citizen login**) | – (empty body)          | `Issue` (current); 401 not logged in. See **"Ben de gördüm"** |
| PATCH  | `/api/issues/:id`            | dashboard (**staff+**) | `{ "status": IssueStatus }`      | `Issue`; 401 without login, 403 for citizens. Staff: only issues assigned to their unit, never `dismissed` (403) |
| POST   | `/api/issues/:id/assign`     | dashboard (**coordinator, admin**) | `{ directorate: DirectorateId \| null }` | `Issue`; an open issue becomes `in_progress`; `null` takes it back to the inbox. 400 unknown unit, 409 closed issue. See **Routing** |
| POST   | `/api/issues/assign-suggested` | dashboard (**coordinator, admin**) | – | `AssignSuggestedResponse`: every unassigned open issue to its suggested unit |
| POST   | `/api/issues/:id/return`     | dashboard (**staff** of the assigned unit) | `{ reason?: ReturnReason, note? }` | `Issue` back in the inbox as `open`; 403 other unit, 409 not assigned or closed |
| GET    | `/api/issues/:id/history`    | dashboard        | –                                | `{ events: IssueEvent[] }` oldest first |
| GET    | `/api/notifications`         | dashboard (**staff+**) | –                          | `{ notifications: Notification[] }` newest first (100), for the caller's desk or unit |
| POST   | `/api/notifications/read`    | dashboard (**staff+**) | `{ ids? }` (omit = all)    | `{ ok: true }` |
| GET    | `/api/directorates`          | dashboard        | –                                | `{ directorates: Directorate[] }` (public) |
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
| GET    | `/api/admin/users`           | dashboard (**admin**) | query: `role`, `directorate` | `{ users: User[] }`: every account, citizens included |
| POST   | `/api/admin/users`           | dashboard (**admin**) | `{ email, password, displayName, role, directorate? }` | `{ user }` (201). Role `coordinator` or `staff` (never `admin`); `staff` needs a `directorate` |
| PATCH  | `/api/admin/users/:id`       | dashboard (**admin**) | `{ displayName?, role?, directorate? }` | `{ user }`. Role `coordinator` ↔ `staff`; a role or unit change logs that user out. Not the admin's own role |
| POST   | `/api/admin/users/:id/password` | dashboard (**admin**) | `{ newPassword }` (≥ 8) | `{ ok: true }`; logs that user out everywhere. Coordinators and staff (citizens have no password) |
| DELETE | `/api/admin/users/:id`       | dashboard (**admin**) | – | `{ ok: true }`; deletes the account and logs it out. Not the admin's own account |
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
                        // bus shelters, bins, park fences…)

// Municipal units (müdürlükler). Added; see "Routing".
type DirectorateId =
  | 'fen_isleri'          // Fen İşleri Müdürlüğü
  | 'iski'                // İSKİ
  | 'destek_hizmetleri'   // Destek Hizmetleri Müdürlüğü
  | 'trafik'              // Trafik Müdürlüğü
  | 'park_bahce'       // Park ve Bahçeler Müdürlüğü
  | 'temizlik';           // Temizlik İşleri Müdürlüğü

type ReturnReason = 'other_department'   // "Başka bir birimin sorumluluk alanı"
                  | 'cannot_repair';     // "Onarılamadı"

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

> A category id that no longer exists in stored data is read as `other`.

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
  photoUrl: string;
  location: GeoPoint;
  note?: string;
  verdict: ReportVerdict;
  analysis: Analysis;
  issueId: string | null;      // null when rejected
  pipeline: { mode: 'fal' | 'mock'; totalMs: number; totalCostUsd: number; stages: PipelineStage[] };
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
  coverPhotoUrl: string;
  fixPreviewUrl?: string;      // optional generated "after repair" image
  statusHistory: StatusChange[]; // oldest first; see "Status history and push notifications"
  suggestedDirectorate: DirectorateId | null; // added: unit suggested for the category (null: "other")
  directorate: DirectorateId | null;          // added: assigned unit; null = in the Koordinatör's inbox
  assignmentHistory: AssignmentChange[];      // added: oldest first; see "Routing"
  reportIds: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

interface StatusChange {
  from: IssueStatus | null;    // null for the creation entry
  to: IssueStatus;
  at: string;
  by: { id: string; displayName: string; directorate?: DirectorateId } | null;
  // null = system (the AI pipeline opened it); directorate (added) = a unit's staff member did it
}

interface AssignmentChange {     // added
  kind: 'assigned' | 'unassigned' | 'returned';  // by a Koordinatör/admin, or returned by the unit
  from: DirectorateId | null;
  to: DirectorateId | null;        // null when unassigned or returned to the inbox
  at: string;
  by: { id: string; displayName: string };
  reason?: ReturnReason;           // returned only
  note?: string;                   // optional, when returned
}

type NotificationAudience = 'admin' | DirectorateId;   // 'admin' = the Koordinatör desk (coordinators + admin)
interface Notification {         // added
  id: string;                      // "ntf_…"
  createdAt: string;
  audience: NotificationAudience;
  kind: 'assigned' | 'unassigned'  // to a unit
      | 'resolved' | ReturnReason; // to the Koordinatör desk
  issueId: string;
  issueTitle: string;
  department: DirectorateId;
  note?: string;
  read: boolean;                   // shared by the audience
}

interface IssueEvent {           // added: GET /api/issues/:id/history
  id: string;
  issueId: string;
  at: string;
  kind: 'assigned' | 'unassigned' | 'started' | 'resolved' | 'reopened' | 'dismissed' | ReturnReason;
  actor: NotificationAudience;     // the Koordinatör desk or the unit that did it
  by?: { id: string; displayName: string };
  department?: DirectorateId;
  fromDepartment?: DirectorateId;
  note?: string;
}

interface Directorate {          // added: GET /api/directorates
  id: DirectorateId;
  name: string;                    // Turkish, e.g. "Fen İşleri Müdürlüğü"
  categories: CategoryId[];        // categories this unit is suggested for
}

interface AssignSuggestedResponse {  // added: POST /api/issues/assign-suggested
  assigned: number;                // issues sent to their suggested unit
  skipped: number;                 // unassigned open issues left (no suggestion, e.g. "other")
  issues: Issue[];                 // the assigned issues, current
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

interface Health { ok: true; pipelineMode: 'fal' | 'mock'; models: Record<string, string> }

type UserRole = 'citizen' | 'staff' | 'admin'
  | 'coordinator';               // added: "Koordinatör", routes issues to units

interface User {
  id: string;                  // "usr_…"; a logged-in citizen's reports use this as reporterId
  email: string;               // staff/admin login; "" for citizens (they log in by phone)
  phone?: string;              // citizens: E.164, e.g. "+905321234567"
  displayName: string;
  role: UserRole;
  directorate?: DirectorateId;   // added: staff only, the unit they work in
  createdAt: string;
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
    **The only one who manages accounts:** create, rename, change role and unit, reset passwords,
    delete (`/api/admin/users`). Can also do everything a Koordinatör can.
  - **Koordinatör** (`coordinator`, many): the municipality's managers. Every new issue arrives in
    their inbox; they send it to a unit (see **Routing**), and can set any status, incl. `dismissed`.
  - **Personel** (`staff`, many): each works in exactly one unit (`user.directorate`). All staff of a
    unit see the same issues: the ones assigned to it. They set `in_progress` / `resolved` on those
    (not `dismissed`), or send one back ("Birime ait değil"). Analytics and CSV export.

  Nobody signs up for a dashboard account; a password reset, a role or unit change, or deletion logs
  the account out everywhere. A citizen cannot use email login.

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
| staff (Personel) | status of their unit's issues (not `dismissed`), "Birime ait değil", analytics, CSV export |
| coordinator (Koordinatör) | route issues to units (one by one or all to their suggestion), any status incl. `dismissed`, analytics, CSV export |
| admin (Yönetici, exactly one) | everything: coordinator rights + all accounts (create, edit, unit, password, delete) |

> **Change for the dashboard:** `PATCH /api/issues/:id` now needs a staff or admin token. Until the
> login screen exists, the backend can run with `DISABLE_STAFF_AUTH=true`. Demo accounts after
> `npm run seed`: admin `admin@demo.city`, coordinator `koordinator@demo.city`, one staff account per
> unit (`staff@demo.city` = Fen İşleri, `iski@`, `destek@`, `trafik@`, `park@`, `temizlik@demo.city`),
> password `demo12345`;
> citizens log in by phone (`+905550000001` … `+905550000006`, code from `devCode`).

The CSV export is a file download, so fetch it with the token and save the blob (a plain link
cannot send the header).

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

## Routing (units / müdürlükler)

Added. Every issue goes through the Koordinatör to one municipal unit.

| Category | Suggested unit (`suggestedDirectorate`) |
| --- | --- |
| `pothole`, `sidewalk` | `fen_isleri` (Fen İşleri Müdürlüğü) |
| `drainage` | `iski` (İSKİ) |
| `streetlight` | `destek_hizmetleri` (Destek Hizmetleri Müdürlüğü) |
| `road_sign` | `trafik` (Trafik Müdürlüğü) |
| `fallen_tree`, `public_property` | `park_bahce` (Park ve Bahçeler Müdürlüğü) |
| `garbage` | `temizlik` (Temizlik İşleri Müdürlüğü) |
| `other` | `null`: no suggestion, the Koordinatör picks |

1. **Inbox.** A new issue has `directorate: null`. The Koordinatör's inbox is
   `GET /api/issues?directorate=unassigned`. A merged report never moves an issue.
2. **Send.** The Koordinatör sends it to the suggested unit or any other with
   `POST /api/issues/:id/assign { directorate }`, or presses **"Tümünü önerilene gönder"**:
   `POST /api/issues/assign-suggested` sends every unassigned, not closed issue to its
   `suggestedDirectorate` (issues without one stay in the inbox). Closed issues cannot be assigned.
   **Assigning starts the work:** an `open` issue becomes `in_progress` at once (no acceptance step),
   so its reporters get the "işleme alındı" push. `{ directorate: null }` takes it back to the inbox.
3. **Work.** Staff load their unit's list with `GET /api/issues?directorate=<their unit>`. All staff
   of a unit see the same issues. They mark them `resolved`.
4. **Send back.** If they cannot do it, staff send it back with
   `POST /api/issues/:id/return { reason, note? }`: `other_department` ("Başka bir birimin
   sorumluluk alanı", default) or `cannot_repair` ("Onarılamadı"). It returns to the inbox as `open`.

Each step is appended to `issue.assignmentHistory` and sent live as `issue.updated` with
`change: "assigned"` (plus `change: "status"` when the status moved).

**Notifications.** The Koordinatör desk (all coordinators and the admin share it) and each unit
have a notification list: `GET /api/notifications` (audience from the token),
`POST /api/notifications/read { ids? }`. A unit gets `assigned` / `unassigned`; the desk gets
`resolved` (a unit resolved it) and `other_department` / `cannot_repair` with the note.

**History.** `GET /api/issues/:id/history` returns the staff and unit actions as `IssueEvent[]`
(oldest first), derived from `statusHistory` and `assignmentHistory`. A status change made by a
routing step (assigning starts the work, returning reopens) is folded into that step.

## Status history and push notifications

Staff move their unit's issues with `PATCH /api/issues/:id`: `open` → `in_progress` (İşlemde) →
`resolved` (Çözüldü). `dismissed` (Geçersiz: not a real municipal problem) is set only by a
Koordinatör or the admin, on any issue. Every real change is appended
to `issue.statusHistory` with the staff member and time; sending the current status again changes
nothing. Show the history as a timeline on the issue detail page.

When an issue moves to `in_progress`, `resolved` or `dismissed`, every citizen who reported it gets
an Expo push notification in Turkish, e.g. *"Sorun çözüldü ✅ — Bildirdiğiniz sorun (çukur) çözüldü.
Teşekkürler, +20 puan kazandınız!"*. The notification's `data` is
`{ type: 'issue.status', issueId, status }`, so a tap can open that issue.

**Mobile setup:** `npx expo install expo-notifications expo-device`, ask for permission, get the token
with `Notifications.getExpoPushTokenAsync({ projectId })` and send it to `POST /api/push/register`
after login (only logged-in citizens report, so only they get notifications), and call
`POST /api/push/unregister` on logout. Push only works on a real device.

## Realtime events

The fal pipeline result reaches both apps **live**, without polling. `GET /api/events` is a
[Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events) stream.
Every message has `event:` set to the event `type`, an increasing `id:`, and `data:` holding the
JSON below. The objects are exactly the ones the REST endpoints return, so the same rendering code
works for both.

```ts
type IssueChange = 'created' | 'merged' | 'confirmed' | 'status' | 'fix_preview'
  | 'assigned';   // added: routed to a unit or returned to the inbox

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
