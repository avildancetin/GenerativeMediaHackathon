# dashboard/ — Municipality web panel

Owner: **Person 2**. Read the root `AGENTS.md` first. Only edit files inside `dashboard/`.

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
- **Live feel**: poll the list every few seconds so a report sent from the phone appears during the
  demo without a reload.
- Optional: a read-only public map route (`/public`) for residents.

## Design guidelines

- Neutral palette, one accent colour, severity as a clear 1–5 scale (colour + number, never colour only).
- Dense, readable tables; generous whitespace around them; system font or Inter.
- Desktop first (≥ 1280 px). It only needs to not break on a laptop screen.
- Every AI decision shows its confidence. Staff must be able to override (change status, dismiss).

## Suggested stack (decide in the first hour, then update this section)

- Vite + React + TypeScript (create-vite 9 / Vite 8 / React 19 as of 2026-11-28).
- Tailwind CSS 4 (`@tailwindcss/vite`).
- Map: Leaflet + `react-leaflet` with OpenStreetMap tiles (no API key needed).
- Data: plain `fetch` against `VITE_API_URL` (default `http://localhost:8787`).
- Shared types: import from `../shared` via a path alias (see `shared/AGENTS.md`).

Scaffold without overwriting this file:

```bash
npm create vite@latest dashboard-tmp -- --template react-ts
```

```bash
cp -rn dashboard-tmp/. dashboard/ && rm -rf dashboard-tmp
```

## Working without the backend

Until the backend's mock mode is up, use JSON fixtures copied from the examples in
`docs/API_CONTRACT.md` (keep them in `dashboard/src/fixtures/`). Switch to the real API with an env var.

## Done when

- [ ] `npm install && npm run dev` opens the panel on 5173 against a local backend.
- [ ] Seeded issues show in the list and on the map; sorting and filters work.
- [ ] Changing an issue's status persists (refresh shows the new status).
- [ ] A photo sent from the phone appears in the list within a few seconds.
- [ ] No API keys anywhere in this folder.
