# backend/ — API + fal vision pipeline

Owner: **Vildan**. Read the root `AGENTS.md` first. Only edit files inside `backend/`
(plus `shared/` and `docs/API_CONTRACT.md` through a `contract/*` PR).

## Responsibilities

- Implement every endpoint in `docs/API_CONTRACT.md`, exactly as written.
- The vision pipeline described in `docs/PIPELINE.md`: upload → analyze → dedupe → priority
  (→ optional fix preview).
- Storage of reports and issues.
- The only place that holds `FAL_KEY` and talks to fal.
- A **mock pipeline mode** that runs with no `FAL_KEY`, so Barış and Berkay can develop against
  a real server without spending credits. Ship this first.
- A seed script that fills the DB with demo issues around the demo city (dashboard needs content).

## Stack (decided)

- Node 22 + TypeScript, run with `tsx` (no build step).
- HTTP: Hono (`hono`, `@hono/node-server`). CORS open to all origins (hackathon).
- fal: `@fal-ai/client` 1.11. `fal.storage.upload(blob)` returns a public URL passed straight to
  models. Vision calls use `fal.run` (direct, lowest latency); the fix preview uses `fal.subscribe`.
- Validation of model JSON output: `zod`.
- Storage: **Postgres (Supabase)** when `DATABASE_URL` is set, otherwise one JSON file
  (`data/db.json`) so the backend still runs with zero setup. Both behind the async `Store`
  interface in `src/db/types.ts`; `src/store.ts` picks one. Driver: `pg`.

## Commands (run inside `backend/`)

| Command | What |
| ------- | ---- |
| `npm install` | install deps (never at the repo root) |
| `npm run dev` | server on `0.0.0.0:8787`, reloads on change; mock mode when `FAL_KEY` is empty |
| `npm run seed` | replace reports/issues with 33 demo issues within 1.3 km of Vadistanbul + demo accounts (on a non-empty database add `-- --yes`) |
| `npm run set-password -- <password> --all` | set the password of every dashboard account (or list emails instead of `--all`); logs them out |
| `npm run smoke` | in-process check of every endpoint against a temp data dir |
| `npm run bench -- <folder> [m1,m2]` | compare vision models on our prompt + photos (needs `FAL_KEY`) |
| `npm run consistency -- <folder> [runs]` | run each photo several times; how stable are category and severity (needs `FAL_KEY`) |
| `npm run typecheck` | `tsc --noEmit` |

## Database

- Postgres schema: `src/db/schema.sql`, applied automatically at startup (idempotent). Issues and
  reports are stored with their full API shape in a `data jsonb` column; the other columns
  (status, category, reporter_id, created_at…) are for filtering, sorting and the Supabase table
  editor. RLS is enabled with no policies, so Supabase's public REST API cannot read the tables;
  the backend connects as the owner.
- Supabase setup: create a project, Connect → **Session pooler** URI (the direct connection is
  IPv6-only and often fails on home Wi-Fi), put it in `backend/.env` as `DATABASE_URL`, run
  `npm run seed` once for demo data, then `npm run dev`. The startup log prints `storage: Postgres …`.
- Safety: `npm run smoke` never uses `DATABASE_URL` (set `SMOKE_DATABASE_URL` to an empty
  throwaway database to test Postgres). `npm run seed` refuses to wipe a database that already has
  reports unless you pass `-- --yes`.
- The dedupe decision is serialised with an in-process lock plus a Postgres advisory lock, so
  several backend instances can share one database.

## Language

Every human-readable string the API returns is **Turkish** (AI descriptions and rationales,
issue titles, citizen messages, stage notes, badges, error messages, CSV headers). All of it lives
in `src/tr.ts`; the analyze/dedupe prompts tell the model to write Turkish. Ids and enum values
(`pothole`, `open`, `not_infrastructure`…) stay English because they are API keys. Code, comments
and logs stay English (repo rule).

## Accounts and auth

Four roles, two ways to log in (contract "Accounts"):

- **Citizens (mobile): phone + SMS code only.** `POST /api/auth/phone/start` → 6-digit code,
  `POST /api/auth/phone/verify` → token; first verify creates the citizen. App flow: number → code →
  name → in. A new citizen gets `needsName: true` and must send the name with `PATCH /api/auth/me`
  (≥ 2 characters); until then reports and confirmations answer 403. No email, no password. Codes: 5 min, 5 tries,
  resend after 30 s, max 5 per hour per number (`src/phone.ts`, in memory, hashed). No SMS provider
  yet: `SMS_MODE=dev` returns the code as `devCode` and logs it masked.
  For demos, `SMS_DEV_CODE=123456` makes every code that fixed value (dev mode only, 6 digits).
- **Dashboard accounts: email + password** via `POST /api/auth/login` (scrypt hashes). Citizens can
  never pass it. Three levels:
  - **admin** (Yönetici): exactly one, the owner of the software. Created at startup from
    `ADMIN_EMAIL` / `ADMIN_PASSWORD` only when no admin exists. The only one who manages accounts
    (`/api/admin/users`): create, rename, change role (coordinator ↔ staff) and unit, reset
    passwords, delete. Nobody can create a second admin or promote anyone to admin; the admin
    cannot change or delete their own account there.
  - **coordinator** (Koordinatör): many. The municipality's manager: every new issue lands in
    their inbox and they route it to a unit (see "Routing" below).
  - **staff** (Personel): many, each in exactly one unit (`user.directorate`). All staff of a unit
    see and work on the same issues: the ones assigned to that unit.

  A role or unit change, a password reset and a deletion log that account out everywhere.

**Viewing is public, acting needs a citizen login** (`requireCitizen` in `src/auth.ts`): reports,
"Ben de gördüm" and push registration answer 401 without login, 403 for staff/admin accounts and
403 until the citizen's name is set. There are no anonymous reports; a `reporterId` in requests is
ignored.

Tokens are opaque, 30 days, stored only as SHA-256. `src/auth.ts` has `attachUser` (every `/api/*`
request) and `requireRole(...)`.

| Who | Can |
| --- | --- |
| anyone (no login) | read issues, issue details, map, stats, live events, reporter profiles |
| citizen (name set) | the above + report, "Ben de gördüm", push registration; all credited to `user.id` |
| staff | status of issues assigned to their unit (not `dismissed`), "Birime ait değil" (`POST /api/issues/:id/return`), `/api/analytics`, `/api/export/issues.csv` |
| coordinator | route issues (`POST /api/issues/:id/assign`, `POST /api/issues/assign-suggested`), status of any issue incl. `dismissed`, analytics, export |
| admin | coordinator rights + `/api/admin/users` (all accounts) |

Demo accounts from `npm run seed` (password `demo12345`): admin `admin@demo.city` (skipped when
the database already has an admin), coordinator `koordinator@demo.city`, one staff account per unit:
`staff@demo.city` (Fen İşleri), `iski@`, `destek@`, `trafik@`, `park@`, `temizlik@demo.city`; citizens `+905550000001` … `+905550000006` (code from `devCode`).
`DISABLE_STAFF_AUTH=true` lets the dashboard change statuses before its login screen exists.

## Routing (directorates / müdürlükler)

Units: `fen_isleri` (Fen İşleri Müdürlüğü), `iski` (İSKİ), `destek_hizmetleri`, `trafik`,
`park_bahce`, `temizlik` (the dashboard's ids; old `park_bahceler` / `temizlik_isleri` are migrated). Ids and the category → suggested unit table live in
`src/types.ts` (`DIRECTORATE_IDS`, `SUGGESTED_DIRECTORATE`); Turkish names in `src/tr.ts`.
`GET /api/directorates` lists them (public).

| Category | Suggested unit |
| --- | --- |
| pothole, sidewalk | Fen İşleri Müdürlüğü |
| drainage | İSKİ |
| streetlight | Destek Hizmetleri Müdürlüğü |
| road_sign | Trafik Müdürlüğü |
| fallen_tree, public_property | Park ve Bahçeler Müdürlüğü |
| garbage | Temizlik İşleri Müdürlüğü |
| other | none: the Koordinatör picks |

1. A new issue has `directorate: null` (the Koordinatör's inbox, `GET /api/issues?directorate=unassigned`)
   and `suggestedDirectorate` from the table. Merged reports keep the issue where it is.
2. The Koordinatör sends it to the suggested unit or any other (`POST /api/issues/:id/assign`), or
   all at once with "Tümünü önerilene gönder" (`POST /api/issues/assign-suggested`; "other" stays).
   Assigning an open issue **starts the work**: it becomes `in_progress` at once (no acceptance
   step; reporters get the "işleme alındı" push). `{ directorate: null }` takes it back to the inbox.
3. Staff of that unit see it (`GET /api/issues?directorate=<unit>`) and mark it Çözüldü, or send it
   back (`POST /api/issues/:id/return { reason, note? }`): `other_department` ("Başka bir birimin
   sorumluluk alanı") or `cannot_repair` ("Onarılamadı"). It goes back to the inbox as `open`.
4. Every routing step is appended to `issue.assignmentHistory` and published as
   `issue.updated` with `change: 'assigned'`. Routing uses the dedupe lock, so it never races a merge.
5. **Notifications** (`GET /api/notifications`, `POST /api/notifications/read { ids? }`): the
   audience comes from the token: coordinators + admin share the `admin` desk, staff get their
   unit's. A unit gets `assigned` / `unassigned`; the desk gets `resolved` (a unit resolved it) and
   the return reasons. `read` is shared within an audience.
6. **History** (`GET /api/issues/:id/history`): `IssueEvent[]` derived from `statusHistory` +
   `assignmentHistory`, with `actor` = `admin` or the unit (`statusHistory[].by.directorate`).

## Status history and push notifications

Staff move their unit's issues between `open` → `in_progress` (İşlemde) → `resolved` (Çözüldü);
only the Koordinatör or admin can set `dismissed` (Geçersiz), on any issue. Each real change appends to `issue.statusHistory` (who, when) and, for the last three,
sends an Expo push to every reporter of that issue whose app registered a token via
`POST /api/push/register`. Texts are in `src/tr.ts` (`pushTextTr`). `PUSH_DRY_RUN=true` logs instead.

## Realtime

`GET /api/events` is a Server-Sent Events stream (see "Realtime events" in `docs/API_CONTRACT.md`).
Anything that changes data must `publish()` from `src/events.ts`: today that is the pipeline
(`report.created`, `issue.updated` created/merged, `stats.updated`), the fix preview
(`issue.updated` fix_preview), `PATCH /api/issues/:id` (`issue.updated` status, `stats.updated`) and
routing (`issue.updated` assigned).

## Mock mode cheat sheet (for Person 2 and 3)

No key ⇒ zero cost, same JSON shapes, ~0.6 s simulated latency. Steer it with the `note` field:
`selfie` → rejected `not_infrastructure`, `blurry`, `screenshot` → `not_a_real_photo`, `nsfw`,
`unsure` → `low_confidence`. Category keywords (EN/TR): `pothole`/`çukur`, `sidewalk`/`kaldırım`,
`drain`/`rögar`, `light`/`lamba`, `sign`/`tabela`, `tree`/`ağaç`, `garbage`/`çöp`, `bench`/`bank` (kent mobilyası).
Otherwise the category comes from a hash of the photo. A second report of the same category within
40 m merges into the existing issue.

## Layout

```
backend/
  .env.example        # committed, no real values
  src/
    index.ts          # server bootstrap, /uploads static (mock photos, seed placeholders)
    config.ts         # env vars + ALL fal model ids in one object
    types.ts          # contract types (move to shared/ once it exists)
    rules.ts          # priority formula, points, distance, ids (pure)
    store.ts          # picks the storage: Postgres (DATABASE_URL) or JSON file
    db/               # Store interface, schema.sql, pgStore.ts, jsonStore.ts
    events.ts         # in-process event bus + replay buffer behind GET /api/events
    stats.ts          # Stats aggregation (REST + stats.updated events)
    auth.ts           # password hashing, sessions, attachUser / requireRole middleware
    analytics.ts      # staff analytics + CSV export
    tr.ts             # ALL user-facing Turkish text (labels, messages, errors, badges)
    push.ts           # Expo push sender (status changes → reporters)
    routes/           # reports, issues, stats, reporters, events (SSE), auth, admin, analytics, push, directorates
    pipeline/
      index.ts        # orchestrator, records per-stage ms + cost
      fal.ts          # the only file importing @fal-ai/client (timeouts, cost extraction)
      prompts.ts      # system prompts (drafted with fal Agent)
      analyze.ts      # verify + classify + severity (one structured VLM call)
      dedupe.ts       # geo prefilter + visual comparison
      fixPreview.ts   # optional generative "after repair" image
      mock.ts         # no-key mode
  scripts/            # seed.ts, smoke.ts, bench.ts
  data/               # gitignored: db file, local uploads in mock mode
```

## Environment

See `.env.example`. `FAL_KEY` empty ⇒ mock mode. Never log the key, never commit `.env`.

## Gotchas

- Phones send 3–12 MB photos. The mobile app resizes on device (~1024 px); still cap upload size here.
- The mobile app reaches the backend over LAN IP or a tunnel, not `localhost`. Bind to `0.0.0.0`.
  Set `PUBLIC_URL` to that address: `/uploads/…` photo URLs are rewritten to it on every read
  (`rehost()` in `src/db/types.ts`), so a new Wi-Fi IP needs a restart, not a reseed.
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
