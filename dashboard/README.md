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
| `src/auth/session.ts`, `src/components/LoginScreen.tsx` | **Demo login only.** The contract has no authentication, so any well-formed email and non-empty password signs in; the session (email and name, never the password) is kept in local or session storage. Replace `signIn()` with a real backend call once the contract defines one. |
| `src/types/proposed.ts` | **Proposed, not in the contract yet:** (1) resolution notice: staff send a photo of the repaired spot to everyone who reported a resolved issue (`POST/GET /api/issues/:id/resolution-notice`); (2) staff overrides: change the AI's severity or revert to it (`PATCH { severity }`, with `aiSeverity` on `Issue`) and a required reason when dismissing (`PATCH { status: 'dismissed', dismissReason }`). All of it works in fixture mode. Against the real API, severity editing and notices are disabled, and dismissing sends only the status, until the contract adds them and `supportsResolutionNotice` / `supportsStaffOverrides` are switched on in `src/api/client.ts`. |

## Design rules

Map first: the light map fills the screen and every panel is a floating white card (16 px radius, soft shadow) over it. A slim icon rail on the left toggles the worklist and filters. Inter for all text with tabular numbers, black for primary actions, coloured dots for status and severity. The UI is in Turkish (`src/lib/labels.ts`, `src/lib/format.ts`). Severity is always colour **and** number. Every AI decision
shows its confidence, and staff can override it (start work, resolve, dismiss, reopen).
Keyboard: `J`/`K` move, `Enter` open, `Esc` close, `/` search.
