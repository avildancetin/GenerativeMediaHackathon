# CivicLens dashboard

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
| `VITE_DATA_SOURCE` | `auto` | `auto`: use the backend if `GET /api/health` answers, else built-in fixtures. `api`: backend only. `fixtures`: never call the backend. |
| `VITE_API_URL` | `http://localhost:8787` | Backend base URL |
| `VITE_POLL_MS` | `4000` | How often the list and stats refresh |
| `VITE_FIXTURE_SIMULATION` | `true` | In fixture mode, add a simulated report every ~15 s to show the live updates |

The pill in the top-right corner shows which source is active.

## Layout

| Path | What |
| ---- | ---- |
| `src/types/contract.ts` | Re-exports the contract from `shared/` (`@shared` alias in `vite.config.ts` and `tsconfig.app.json`, see `shared/AGENTS.md`), plus `IssueDetail`, a positional `computePriority` wrapper for fixtures and `PRIORITY_MAX`. |
| `src/api/client.ts` | `GET /api/issues`, `GET /api/issues/:id`, `PATCH /api/issues/:id`, `GET /api/stats`, `GET /api/health`, plus the fixture fallback |
| `src/fixtures/` | Contract example (verbatim) and an in-memory fixture backend generated around it |
| `src/hooks/useDashboard.ts` | Connection, polling, optimistic status updates, "new report" highlighting |
| `src/components/` | Icon side rail (with system status and shortcut popovers), floating worklist card with status chips, filter panel, ranked table, Leaflet map, floating issue detail card |
| `src/lib/ui.ts` | Shared class strings (card, buttons) |
| `src/auth/session.ts`, `src/components/LoginScreen.tsx` | Sign-in picks its mode from `GET /api/health`. **Backend up:** real login with `POST /api/auth/login`; the bearer token is sent on every request, a 401 sends you back to the login screen, and sign-out calls `POST /api/auth/logout`. All backend roles (admin, coordinator, staff) get the coordinator view, because the backend has no departments yet. The login screen fills the `npm run seed` accounts in one click. **Backend down (fixtures):** seven client-side demo accounts with one shared demo password (`DEMO_PASSWORD`): `admin@bel.tr` (coordinator), plus `iski@`, `fen@`, `destek@`, `trafik@`, `park@`, `temizlik@bel.tr` (departments). A demo session is sent back to the login screen once the backend answers. The password is never stored. |
| `src/lib/departments.ts` | Departments and the category → department suggestion: pothole, sidewalk and street furniture (`public_property`) → Fen İşleri, drainage → İSKİ, streetlight → Destek Hizmetleri, road sign → Trafik, fallen tree → Park ve Bahçeler, garbage → Temizlik İşleri, other → no suggestion. No suggestion is shown when the suggested department already sent the issue back as not theirs. |
| `src/types/proposed.ts` | **Proposed, not in the contract yet** (the shapes and endpoints are documented in the file): (1) staff overrides: severity override with `aiSeverity`, and a dismiss reason; (2) assignment: `PATCH { assignedTo }`, an open issue goes straight to `in_progress` on the department's list; (3) department actions: resolve, or send back with "Başka bir birimin sorumluluk alanı" or "Onarılamadı" plus a note (`returned` on `Issue`); (4) login, roles and notifications; (5) issue history (`GET /api/issues/:id/history`), shown as the "Zaman çizelgesi" timeline in the issue card together with report arrivals; against the real API the timeline uses the contract's `statusHistory` instead. All of it works in fixture mode. Against the real API these are disabled (`supportsStaffOverrides`, `supportsAssignment`, `supportsDepartments` in `src/api/client.ts`) until the contract adds them; the suggested department is still shown. |

## Roles

| | Coordinator (`admin@bel.tr`) | Department (e.g. `iski@bel.tr`) |
| --- | --- | --- |
| Sees | Every issue, a "Birim" column and filter, "Geri gönderildi" / "Onarılamadı" tags | Only issues assigned to it (client-side filter; the backend must enforce this) |
| Assign / reassign | Yes, with the suggested department one click away, or "Önerileri uygula" in the worklist header to assign every open, unassigned issue in view to its suggestion (after a confirm that shows the count per department) | No |
| Severity, dismiss, reopen | Yes | No |
| Resolve | Yes | Yes |
| Send back | | "Başka bir birimin sorumluluk alanı" (note optional) or "Onarılamadı" (note required); the issue returns to the coordinator as open |
| Notifications (bell in the side rail) | Department resolved / sent back, with the note | New assignment, assignment taken back |

A sent-back reason stays on the issue after reassignment ("Daha önce … geri gönderdi") and in the timeline.

In fixture mode the data lives in memory, so sign out and sign in as another account in the same tab to see both sides; a page reload resets it.

## Design rules

Map first: the light map fills the screen and every panel is a floating white card (16 px radius, soft shadow) over it. A slim icon rail on the left toggles the worklist and filters. Inter for all text with tabular numbers, black for primary actions, coloured dots for status and severity. The UI is in Turkish (`src/lib/labels.ts`, `src/lib/format.ts`). Severity is always colour **and** number. Every AI decision
shows its confidence, and staff can override it (start work, resolve, dismiss, reopen).
Keyboard: `J`/`K` move, `Enter` open, `Esc` close, `/` search.
