# Mahal

**Crowdsourced infrastructure reports, cleaned up by a fal vision pipeline.**

Cities pay for sensor-equipped vehicle fleets to map potholes and broken sidewalks. Residents already
see every one of these problems, and a phone photo costs almost nothing. The hard part is quality:
wrong categories, blurry photos, ten duplicates of one pothole, no sense of severity.

Mahal runs every photo through a vision pipeline on [fal](https://fal.ai) that:

1. **verifies** the image (real outdoor infrastructure photo, sharp enough, safe),
2. **classifies** the issue (pothole, sidewalk, drainage, streetlight, sign, …),
3. **estimates severity** (1–5),
4. **merges duplicates** by location and visual similarity,
5. **ranks** the resulting issues for the municipality,
6. **filters out inappropriate photos**: an NSFW check runs before any photo can be published,
7. **blurs faces and licence plates** found by text-prompted segmentation, so the public map never
   shows a person or a car's plate (if the check fails, the photo stays private),
8. **turns a spoken note into text**: the optional description can be dictated in Turkish instead of
   typed, transcribed by a speech-to-text model.

Residents get instant feedback in the mobile app; the municipality gets a ranked worklist and a map.

> Generative Media Hackathon · Dev track · 28–29 November 2026

## How to run it

You need **Node 22** (`.nvmrc`), **npm**, and for real analysis a **fal API key**
([fal.ai/dashboard/keys](https://fal.ai/dashboard/keys)). Optional: a **Supabase** project (or any
Postgres) so the phone and the dashboard share one database, and **Expo Go** (SDK 58) on an iPhone or
Android phone. Each app installs and runs on its own: there is no root `package.json`, so never run
`npm install` in the repository root.

```bash
git clone https://github.com/avildancetin/GenerativeMediaHackathon.git
cd GenerativeMediaHackathon
```

Use three terminal windows, one per app.

### 1. Backend (port 8787)

```bash
cd backend
cp .env.example .env
npm install
```

Edit `backend/.env`:

| Variable | Value |
| -------- | ----- |
| `FAL_KEY` | your fal key. Empty = **mock mode**: same API, simulated analysis, zero cost |
| `DATABASE_URL` | Supabase → Connect → **Session pooler** URI with your database password. Empty = a local JSON file (`backend/data/`) |
| `PUBLIC_URL` | the address phones use to reach this laptop, e.g. `http://192.168.1.20:8787` (macOS: `ipconfig getifaddr en0`). `http://localhost:8787` only works on the laptop itself |
| `SMS_DEV_CODE` | optional, e.g. `123456`: every phone login code is this value (demo only; otherwise the code is random and shown in the app) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | optional: creates the one admin account at startup if the database has none |
| `ENABLE_FIX_PREVIEW` | `true` to generate the "after repair" image (costs extra) |

The database tables are created automatically. Fill it with demo data once (35 issues around
Vadistanbul, demo accounts), then start the server:

```bash
npm run seed            # on a database that already has reports: npm run seed -- --yes (replaces them)
npm run dev
```

The startup log shows `pipeline mode: fal` (or `mock`), `storage: Postgres …` (or the JSON file) and
`backend listening on http://0.0.0.0:8787`. Check: `curl localhost:8787/api/health`.

### 2. Dashboard (port 5173)

```bash
cd dashboard
npm install
npm run dev
```

Open <http://localhost:5173>. Demo accounts from the seed, password `demo12345`:

| Account | Sees |
| ------- | ---- |
| `koordinator@demo.city` | every issue; assigns them to departments |
| `fen@`, `iski@`, `destek@`, `trafik@`, `park@`, `temizlik@demo.city` | one department's worklist |
| `admin@demo.city` (only if `ADMIN_EMAIL` did not create an admin first) | everything, plus user management |

The dashboard uses only the real backend (`VITE_DATA_SOURCE=api`, default): while the backend is down
it says so and retries. Without any backend, `VITE_DATA_SOURCE=fixtures npm run dev` shows built-in
test data. Env vars: [dashboard/.env.example](dashboard/.env.example) (put overrides in
`dashboard/.env.local`).

### 3. Mobile app (Expo, port 8081)

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with Expo Go (iPhone: the Camera app; Android: inside Expo Go). The phone must be on
the same Wi-Fi as the laptop; the app finds the backend on the laptop's LAN address automatically.
Log in with any Turkish mobile number (e.g. `0555 000 00 01`, a seed citizen): the code is shown in
the app (or is your `SMS_DEV_CODE`), then enter a name.

**If the Wi-Fi blocks phone ↔ laptop traffic** (common at venues): start Expo with
`npx expo start --tunnel` (needs `npx expo login`; or `--tunnel ngrok`), give the backend its own
tunnel with `npx cloudflared tunnel --url http://localhost:8787`, put that https address in
`mobile/.env` as `EXPO_PUBLIC_API_URL` and in `backend/.env` as `PUBLIC_URL`, restart both, and run
`npx expo start --tunnel --clear`. More: [mobile/AGENTS.md](mobile/AGENTS.md).

### Sending a report without the app

The same requests the app makes. Log in a citizen, then post a photo with a location:

```bash
P=+905550000001
CODE=$(curl -s localhost:8787/api/auth/phone/start -H 'content-type: application/json' -d "{\"phone\":\"$P\"}" | python3 -c "import sys,json; print(json.load(sys.stdin)['devCode'])")
TOKEN=$(curl -s localhost:8787/api/auth/phone/verify -H 'content-type: application/json' -d "{\"phone\":\"$P\",\"code\":\"$CODE\"}" | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")
curl -s -X PATCH localhost:8787/api/auth/me -H 'content-type: application/json' -H "Authorization: Bearer $TOKEN" -d '{"displayName":"Ayşe Yılmaz"}'
curl -s localhost:8787/api/reports -H "Authorization: Bearer $TOKEN" -F photo=@photo.jpg -F lat=41.1068 -F lng=28.9896
```

Photos up to 12 MB (`MAX_UPLOAD_MB`); shrink larger ones first (macOS: `sips -Z 1600 photo.jpg`). One
number can ask for a new code every 30 s. The report appears live on the dashboard.

### Checks

```bash
cd backend && npm run typecheck && npm run smoke      # every endpoint, in-process, temp data dir
cd dashboard && npm run lint && npm run build
cd mobile && npx tsc --noEmit
```

## Repository layout

| Folder       | Contents                                                |
| ------------ | ------------------------------------------------------- |
| `backend/`   | HTTP API and the fal vision pipeline                    |
| `dashboard/` | Municipality web panel (desktop)                        |
| `mobile/`    | Citizen app (Expo / React Native)                       |
| `shared/`    | Types shared by all apps (the API contract in code)     |
| `docs/`      | [API contract](docs/API_CONTRACT.md), [pipeline design](docs/PIPELINE.md), [team workflow](docs/TEAM.md) |

## Models used and why

Details, measurements and prompts: [docs/PIPELINE.md](docs/PIPELINE.md).

| Step | fal model / service | Why |
| ---- | ------------------- | --- |
| Photo storage | fal storage (`fal.storage.upload`) | The shrunk, EXIF-free photo gets a private URL that only the models see; nothing is public before the privacy check |
| Verify, classify, severity and duplicate check (one call) | `google/gemini-3.8-flash` via `openrouter/router/vision` | One vision call makes all four decisions, with nearby open issues' photos attached for the duplicate check; its reasoning catches AI-generated photos that 2.5-flash missed |
| Same, fallback | `google/gemini-2.5-flash` via `openrouter/router/vision` | Used once when the primary call times out or returns invalid JSON twice, so a report never fails on one bad call |
| Privacy: NSFW gate | `fal-ai/imageutils/nsfw` | Cheapest check before anything reaches the public map |
| Privacy: faces and licence plates | `fal-ai/sam-3/image` (prompts `face`, `license plate`), blurred locally with sharp | Text-prompted segmentation without a custom detector; blurring locally is free. Fails closed: the photo stays private on any error |
| Voice note to text | `fal-ai/elevenlabs/speech-to-text/scribe-v2` (Turkish) | Accurate Turkish transcription for the report note |
| "After repair" preview (optional, `ENABLE_FIX_PREVIEW`) | `google/nano-banana-2.1/edit` (fallback `fal-ai/flux-2/klein/9b/edit`) | Image edit of the blurred cover showing the fixed street; off the critical path, so nobody waits for it |

Looked at and not used: `fal-ai/imageutils/depth` (considered as a depth cue for pothole severity). Model choices were checked with fal Agent and compared
on our own photos with `npm run bench` and `npm run consistency` in `backend/`.

## Team

- Ayşe Vildan Çetin: backend, fal pipeline, API contract
- Barış Nuri Kavafoğlu: municipality dashboard
- Kamil Berkay Çetin: citizen mobile app
