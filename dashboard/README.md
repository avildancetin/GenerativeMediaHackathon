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

## Against the real backend

- **Staff login.** With a live backend the panel opens on a login screen (`POST /api/auth/login`); the
  bearer token is kept in `localStorage` and sent on every request, so status changes are accepted.
  Citizen accounts are refused. Log out from the avatar at the bottom of the side rail. After
  `npm run seed` in `backend/`: `staff@demo.city` / `demo12345`. Fixture mode needs no login.
- **Live updates.** The panel listens to `GET /api/events` (Server-Sent Events): new reports, merges,
  status changes and stats arrive within a second. Polling drops to every 30 s as a safety net and
  goes back to `VITE_POLL_MS` if the stream disconnects.
- **Status history.** The issue card shows `issue.statusHistory` ("Durum geçmişi"): who moved it to
  which status and when.
- **Not used with the real backend (team decision):** staff severity override and dismiss reasons.
  The backend keeps the AI's severity and stores only the status, so those controls only appear in
  fixture mode. "Geçersiz say" is a plain status change.

## Layout

| Path | What |
| ---- | ---- |
| `src/types/contract.ts` | Copy of the contract types and the priority formula. Temporary until `shared/` lands, then replace with `@shared` imports. |
| `src/api/client.ts` | `GET /api/issues`, `GET /api/issues/:id`, `PATCH /api/issues/:id`, `GET /api/stats`, `GET /api/health`, plus the fixture fallback |
| `src/fixtures/` | Contract example (verbatim) and an in-memory fixture backend generated around it |
| `src/hooks/useDashboard.ts` | Connection, polling, optimistic status updates, "new report" highlighting |
| `src/components/` | Icon side rail (with system status and shortcut popovers), floating worklist card with status chips, filter panel, ranked table, Leaflet map, floating issue detail card |
| `src/lib/ui.ts` | Shared class strings (card, buttons) |
| `src/auth/session.ts`, `src/components/LoginScreen.tsx` | Staff login. **Backend up:** real login (`POST /api/auth/login`, staff and admins only); the token is kept by `src/api/client.ts` ("oturumumu açık tut" = localStorage, otherwise this tab only), re-checked at start, any 401 returns to the login screen, sign-out revokes it. **Fixture mode:** demo sign-in, any well-formed email and non-empty password. The password is never stored. |
| `src/types/proposed.ts` | **Proposed, not in the contract yet:** (1) resolution notice: staff send a photo of the repaired spot to everyone who reported a resolved issue (`POST/GET /api/issues/:id/resolution-notice`); (2) staff overrides: change the AI's severity or revert to it (`PATCH { severity }`, with `aiSeverity` on `Issue`) and a required reason when dismissing (`PATCH { status: 'dismissed', dismissReason }`). All of it works in fixture mode. Against the real API, severity editing and notices are disabled, and dismissing sends only the status, until the contract adds them and `supportsResolutionNotice` / `supportsStaffOverrides` are switched on in `src/api/client.ts`. |

## Design rules

Map first: the light map fills the screen and every panel is a floating white card (16 px radius, soft shadow) over it. A slim icon rail on the left toggles the worklist and filters. Inter for all text with tabular numbers, black for primary actions, coloured dots for status and severity. The UI is in Turkish (`src/lib/labels.ts`, `src/lib/format.ts`). Severity is always colour **and** number. Every AI decision
shows its confidence, and staff can override it (start work, resolve, dismiss, reopen).
Keyboard: `J`/`K` move, `Enter` open, `Esc` close, `/` search.
