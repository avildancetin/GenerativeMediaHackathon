# dashboard/ — Municipality web panel

Owner: **Barış**. Read the root `AGENTS.md` first. Only edit files inside `dashboard/`.

## Who uses it

City staff at a desk, on a large screen. They want to know **what to fix first, where it is, and how
sure we are**. Tone: official, calm, trustworthy. Think government service design, not a startup
landing page.

## Responsibilities

- **Ranked worklist**: issues sorted by `priorityScore`; columns for category, severity, report count,
  age, status. Filter by status and category.
- **Map**: every open issue as a pin, colour by severity, click to open the detail.
- **Issue detail**: cover photo, all merged report photos, AI analysis (category, confidence,
  severity rationale), priority breakdown, optional "after repair" preview, status actions
  (`in_progress`, `resolved`, `dismissed`) via `PATCH /api/issues/:id`.
- **Stats strip**: open / in progress / resolved counts, reports today, average pipeline latency and
  cost (from `GET /api/stats`). Latency and cost numbers support our judging story.
- **Live feel**: listen to `GET /api/events` (Server-Sent Events) so a report sent from the phone
  appears during the demo without a reload; polling is only the fallback.
- Optional: a read-only public map route (`/public`) for residents.

## Design guidelines

- Neutral palette, one accent colour, severity as a clear 1–5 scale (colour + number, never colour only).
- Dense, readable tables; generous whitespace around them; system font or Inter.
- Desktop first (≥ 1280 px). It only needs to not break on a laptop screen.
- Every AI decision shows its confidence. Staff must be able to override (change status, dismiss).

## Stack (decided 2026-11-28)

- Vite 8 + React 19 + TypeScript 7, scaffolded with create-vite (react-ts template).
- Tailwind CSS 4 via `@tailwindcss/vite`; design tokens in `src/index.css` (`@theme`).
- Map: Leaflet + `react-leaflet`, OpenStreetMap tiles (no API key).
- Data: plain `fetch` in `src/api/client.ts` against `VITE_API_URL` (default `http://localhost:8787`).
- Shared types: imported from `shared/` through the `@shared` alias (`vite.config.ts`,
  `tsconfig.app.json`); `src/types/contract.ts` only re-exports them.
- Lint: `npm run lint` (oxlint). Build check: `npm run build`.

Run: `npm install && npm run dev` (port 5173). Details and env vars: `dashboard/README.md`.

## Working without the backend

`VITE_DATA_SOURCE=auto` (default) uses the backend when `GET /api/health` answers and otherwise falls
back to the in-memory fixtures in `src/fixtures/` (built around the verbatim contract example; a simulated
new report every ~15 s only with `VITE_FIXTURE_SIMULATION=true`). Force one side with `VITE_DATA_SOURCE=api` or `fixtures`.

## Done when

- [ ] `npm install && npm run dev` opens the panel on 5173 against a local backend.
- [ ] Seeded issues show in the list and on the map; sorting and filters work.
- [ ] Changing an issue's status persists (refresh shows the new status).
- [ ] A photo sent from the phone appears in the list within a few seconds.
- [ ] No API keys anywhere in this folder.
