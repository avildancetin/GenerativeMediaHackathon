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
| `src/types/contract.ts` | Copy of the contract types and the priority formula. Temporary until `shared/` lands, then replace with `@shared` imports. |
| `src/api/client.ts` | `GET /api/issues`, `GET /api/issues/:id`, `PATCH /api/issues/:id`, `GET /api/stats`, `GET /api/health`, plus the fixture fallback |
| `src/fixtures/` | Contract example (verbatim) and an in-memory fixture backend generated around it |
| `src/hooks/useDashboard.ts` | Connection, polling, optimistic status updates, "new report" highlighting |
| `src/components/` | Icon side rail (with system status and shortcut popovers), floating worklist card with status chips, filter panel, ranked table, Leaflet map, floating issue detail card |
| `src/lib/ui.ts` | Shared class strings (card, buttons) |
| `src/auth/session.ts`, `src/components/LoginScreen.tsx` | **Real login against the backend** (`POST /api/auth/login`, bearer token in local or session storage, revoked on sign-out; a 401 sends you back to the login screen). The backend account decides the view: admin and Koordinatör accounts get the coordinator view, a staff account the view of its unit (`user.directorate`). Without a backend (fixtures) the same seven demo accounts sign in locally. The login screen's one-click buttons fill in the backend seed accounts (`koordinator@demo.city`, `staff@demo.city` = Fen İşleri, `iski@`, `destek@`, `trafik@`, `park@`, `temizlik@demo.city`, password `demo12345`). |
| `src/lib/departments.ts` | Departments and the category → department suggestion: pothole and sidewalk → Fen İşleri, drainage → İSKİ, streetlight → Destek Hizmetleri, road sign → Trafik, fallen tree → Park ve Bahçeler, garbage and graffiti → Temizlik İşleri, other → no suggestion. No suggestion is shown when the suggested department already sent the issue back as not theirs. |
| `src/types/proposed.ts` | Shapes the console works with. Assignment, department actions, notifications and the issue history are now in the contract ("Routing") and on against the real backend (`supportsAssignment`, `supportsDepartments` in `src/api/client.ts`); the client maps the backend's `directorate` / `assignmentHistory` to `assignedTo` / `assignedAt` / `returned`. Severity override and dismiss reasons stay fixture-only (`supportsStaffOverrides: false`: the backend keeps the AI's severity). |

## Roles

| | Coordinator (`koordinator@demo.city`, or the admin) | Department (e.g. `iski@demo.city`) |
| --- | --- | --- |
| Sees | Every issue, a "Birim" column and filter, "Geri gönderildi" / "Onarılamadı" tags | Only issues assigned to it (the backend also refuses changes to other units' issues) |
| Assign / reassign | Yes, with the suggested department one click away, or "Önerileri uygula" in the worklist header to assign every open, unassigned issue in view to its suggestion (after a confirm that shows the count per department) | No |
| Severity (fixtures only), dismiss, reopen | Yes | No |
| Resolve | Yes | Yes |
| Send back | | "Başka bir birimin sorumluluk alanı" (note optional) or "Onarılamadı" (note required); the issue returns to the coordinator as open |
| Notifications (bell in the side rail) | Department resolved / sent back, with the note | New assignment, assignment taken back |

A sent-back reason stays on the issue after reassignment ("Daha önce … geri gönderdi") and in the timeline.

In fixture mode the data lives in memory, so sign out and sign in as another account in the same tab to see both sides; a page reload resets it.

## Design rules

Map first: the light map fills the screen and every panel is a floating white card (16 px radius, soft shadow) over it. A slim icon rail on the left toggles the worklist and filters. Inter for all text with tabular numbers, black for primary actions, coloured dots for status and severity. The UI is in Turkish (`src/lib/labels.ts`, `src/lib/format.ts`). Severity is always colour **and** number. Every AI decision
shows its confidence, and staff can override it (start work, resolve, dismiss, reopen).
Keyboard: `J`/`K` move, `Enter` open, `Esc` close, `/` search.
