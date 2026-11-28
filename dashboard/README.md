# Mahal dashboard

Desktop web panel for municipality staff: a ranked worklist of infrastructure issues, a map, issue
detail with the AI analysis and pipeline cost/latency, and status actions.

## Run

```bash
npm install
```

```bash
npm run dev
```

Opens on http://localhost:5173. Node 22 (see the root `.nvmrc`).

## Data source

The panel talks only to the backend (`docs/API_CONTRACT.md`), never to fal. Configure it with env vars
(copy `.env.example` to `.env.local`):

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `VITE_DATA_SOURCE` | `api` | `api`: the real backend only; while it is down the console says so and retries, it never shows test data. `fixtures`: built-in test data only (offline demo). `auto`: backend if `GET /api/health` answers, else fixtures. |
| `VITE_API_URL` | `http://localhost:8787` | Backend base URL |
| `VITE_POLL_MS` | `4000` | How often the list and stats refresh without the live stream (fixtures, or while `/api/events` is down). With the stream connected the panel refetches on every event and polls only every 30 s as a safety net. |
| `VITE_FIXTURE_SIMULATION` | `false` | `true`: in fixture mode, add a simulated report every ~15 s (offline demo of live updates). Off by default so test reports are never mistaken for real ones |

Against the backend the panel listens to `GET /api/events` (Server-Sent Events) and refetches the list, stats, notifications and the open issue whenever an `issue.updated`, `report.created` or `stats.updated` event arrives. "Sistem durumu" in the side rail shows whether the live stream is connected.

## Layout

| Path | What |
| ---- | ---- |
| `src/types/contract.ts` | Re-exports the contract from `shared/` (`@shared` alias in `vite.config.ts` and `tsconfig.app.json`, see `shared/AGENTS.md`), plus `IssueDetail`, a positional `computePriority` wrapper for fixtures and `PRIORITY_MAX`. |
| `src/api/client.ts` | Issues, stats, health, login, the department endpoints, notifications, `/api/admin/users` and the `/api/events` subscription, plus the fixture fallback. Department features switch on when `GET /api/health` lists the `departments` feature. |
| `src/fixtures/` | Contract example (verbatim) and an in-memory fixture backend generated around it |
| `src/hooks/useDashboard.ts` | Connection, polling, optimistic status updates, "new report" highlighting |
| `src/components/` | Icon side rail (with system status and shortcut popovers), floating worklist card with status chips, filter panel, ranked table, Leaflet map, floating issue detail card |
| `src/lib/ui.ts` | Shared class strings (card, buttons) |
| `src/auth/session.ts`, `src/components/LoginScreen.tsx`, `src/fixtures/accounts.ts` | Sign-in picks its mode from `GET /api/health`. **Backend up:** `POST /api/auth/login`; the bearer token is sent on every request, a 401 returns to the login screen, sign-out calls `POST /api/auth/logout`; the login screen fills the `npm run seed` accounts (`admin@`, `koordinator@`, `iski@`, `fen@`, `destek@`, `trafik@`, `park@`, `temizlik@demo.city`) in one click. **Backend down:** the same set of accounts in memory (`fixtures/accounts.ts`, `@bel.tr`, shared `DEMO_PASSWORD`). A fixture session is sent back to the login screen once the backend answers. The password is never stored. |
| `src/components/AccountsPanel.tsx` | Account management for the admin (Yönetici): list, create (department account, coordinator or plain staff), rename, change type or department, reset password. Uses `/api/admin/users` (or the fixture accounts). |
| `src/lib/departments.ts` | Departments and the category → department suggestion: pothole, sidewalk and street furniture (`public_property`) → Fen İşleri, drainage → İSKİ, streetlight → Destek Hizmetleri, road sign → Trafik, fallen tree → Park ve Bahçeler, garbage → Temizlik İşleri, other → no suggestion. No suggestion is shown when the suggested department already sent the issue back as not theirs. |
| `src/types/proposed.ts` | Re-exports the department types from the contract (docs/API_CONTRACT.md "Departments", `shared/`) plus the dashboard's own `Role` / `Audience`. Assignment, department actions, severity override, dismiss reasons, `issue.activity` (the "Zaman çizelgesi" timeline) and notifications all work in fixtures and against a backend that lists the `departments` feature. Against an older backend they are off and the timeline falls back to `statusHistory`. |

## Roles

Every account sees the panel for its role. A staff account with a `department` is a department account; the admin (Yönetici) has everything the coordinator has, plus account management.

| | Admin (Yönetici) | Coordinator (Koordinatör) | Department (e.g. İSKİ) |
| --- | --- | --- | --- |
| Sees | Every issue, "Birim" column and filter, "Geri gönderildi" / "Onarılamadı" tags | Same | Only issues assigned to it (client-side filter; reads are public, the backend enforces who may act) |
| Assign / reassign | Yes: suggested department in one click, or "Önerileri uygula" for every open, unassigned issue in view | Yes | No |
| Severity, dismiss, reopen | Yes | Yes | No |
| Resolve | Yes | Yes | Yes |
| Send back | | | "Başka bir birimin sorumluluk alanı" (note optional) or "Onarılamadı" (note required); the issue returns to the coordinators as open |
| Notifications (bell) | Department resolved / sent back, with the note | Same | New assignment, assignment taken back |
| Account management ("Hesap yönetimi" in the side rail) | Yes | No (the API allows coordinators to manage staff; the panel keeps them on the console) | No |

A sent-back reason stays on the issue after reassignment ("Daha önce … geri gönderdi") and in the timeline.

In fixture mode the data lives in memory, so sign out and sign in as another account in the same tab to see both sides; a page reload resets it. Against the backend, open two browsers (e.g. coordinator and İSKİ) and the live stream keeps both in sync.

## Design rules

Map first: the light map fills the screen and every panel is a floating white card (16 px radius, soft shadow) over it. A slim icon rail on the left toggles the worklist and filters. Inter for all text with tabular numbers, black for primary actions, coloured dots for status and severity. The UI is in Turkish (`src/lib/labels.ts`, `src/lib/format.ts`). Severity is always colour **and** number. Every AI decision
shows its confidence, and staff can override it (start work, resolve, dismiss, reopen).
Keyboard: `J`/`K` move, `Enter` open, `Esc` close, `/` search.
