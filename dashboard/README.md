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
| `src/components/` | Command bar (KPIs + system status popover), filters, ranked table, Leaflet map, issue drawer |

## Design rules

"Civic brutalism": matte concrete surfaces, a sharp 1px grid, no radius or shadow, signal orange (`#E85D04`) as the single accent, IBM Plex Sans for text and JetBrains Mono for numbers and labels. The UI is in Turkish (`src/lib/labels.ts`, `src/lib/format.ts`). Severity is always colour **and** number. Every AI decision
shows its confidence, and staff can override it (start work, resolve, dismiss, reopen).
Keyboard: `J`/`K` move, `Enter` open, `Esc` close, `/` search.
