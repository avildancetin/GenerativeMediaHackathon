# backend/ — API + fal vision pipeline

Owner: **Person 1**. Read the root `AGENTS.md` first. Only edit files inside `backend/`
(plus `shared/` and `docs/API_CONTRACT.md` through a `contract/*` PR).

## Responsibilities

- Implement every endpoint in `docs/API_CONTRACT.md`, exactly as written.
- The vision pipeline described in `docs/PIPELINE.md`: upload → analyze → dedupe → priority
  (→ optional fix preview).
- Storage of reports and issues.
- The only place that holds `FAL_KEY` and talks to fal.
- A **mock pipeline mode** that runs with no `FAL_KEY`, so Person 2 and Person 3 can develop against
  a real server without spending credits. Ship this first.
- A seed script that fills the DB with demo issues around the demo city (dashboard needs content).

## Suggested stack (decide in the first hour, then update this section)

- Node 22 + TypeScript, run with `tsx` (no build step).
- HTTP: Hono (`hono`, `@hono/node-server`). CORS open to all origins (hackathon).
- fal: `@fal-ai/client` (latest was 1.11.0 on 2026-11-28). `fal.storage.upload(blob)` returns a
  public URL you can pass straight to models, so you don't need your own file hosting.
- Validation of model JSON output: `zod`.
- Storage: a JSON file or SQLite behind a single `store` module. No hosted DB needed.
- Alternative: Python + FastAPI + `fal-client` is fine too. The contract is what matters.

Scaffold (from repo root):

```bash
cd backend && npm init -y && npm install @fal-ai/client hono @hono/node-server zod && npm install -D tsx typescript @types/node
```

## Suggested layout

```
backend/
  .env.example        # committed, no real values
  src/
    index.ts          # server bootstrap
    config.ts         # env vars + ALL fal model ids in one object
    routes/           # reports, issues, stats, reporters
    pipeline/
      index.ts        # orchestrator, records per-stage ms + cost
      analyze.ts      # verify + classify + severity (one structured VLM call)
      dedupe.ts       # geo prefilter + visual comparison
      fixPreview.ts   # optional generative "after repair" image
      mock.ts         # no-key mode
    store.ts
  scripts/seed.ts
  data/               # gitignored: db file, local uploads in mock mode
```

## Environment

See `.env.example`. `FAL_KEY` empty ⇒ mock mode. Never log the key, never commit `.env`.

## Gotchas

- Phones send 3–12 MB photos. Ask Person 3 to resize on device (~1024 px); still cap upload size here.
- The mobile app reaches the backend over LAN IP or a tunnel, not `localhost`. Bind to `0.0.0.0`.
- Return `pipeline.stages[]` timings and `costUsd` on every report: the dashboard shows them and they
  are our evidence for "cost/speed trade-offs" in judging.
- `openrouter/router/vision` returns `usage.cost` per call, use it for cost tracking.

## Done when

- [ ] `npm run dev` starts the server on 8787 in mock mode with no `.env`.
- [ ] `POST /api/reports` with a real photo returns a verdict in < ~4 s with a real `FAL_KEY`.
- [ ] Two photos of the same pothole from ~10 m apart end up as one issue with `reportCount: 2`.
- [ ] A selfie / screenshot is rejected with a `rejectReason`.
- [ ] `npm run seed` gives the dashboard ~30 realistic issues.
- [ ] Models + reasons written in `docs/PIPELINE.md` and the README table.
