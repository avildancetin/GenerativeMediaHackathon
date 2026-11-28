# CivicLens (working name)

**Crowdsourced infrastructure reports, cleaned up by a fal vision pipeline.**

Cities pay for sensor-equipped vehicle fleets to map potholes and broken sidewalks. Residents already
see every one of these problems, and a phone photo costs almost nothing. The hard part is quality:
wrong categories, blurry photos, ten duplicates of one pothole, no sense of severity.

CivicLens runs every photo through a vision pipeline on [fal](https://fal.ai) that:

1. **verifies** the image (real outdoor infrastructure photo, sharp enough, safe),
2. **classifies** the issue (pothole, sidewalk, drainage, streetlight, sign, …),
3. **estimates severity** (1–5),
4. **merges duplicates** by location and visual similarity,
5. **ranks** the resulting issues for the municipality.

Residents get instant feedback in the mobile app; the municipality gets a ranked worklist and a map.

> Generative Media Hackathon · Dev track · 28–29 November 2026

## Repository layout

| Folder       | Contents                                                |
| ------------ | ------------------------------------------------------- |
| `backend/`   | HTTP API and the fal vision pipeline                    |
| `dashboard/` | Municipality web panel (desktop)                        |
| `mobile/`    | Citizen app (Expo / React Native)                       |
| `shared/`    | Types shared by all apps (the API contract in code)     |
| `docs/`      | [API contract](docs/API_CONTRACT.md), [pipeline design](docs/PIPELINE.md), [team workflow](docs/TEAM.md) |

## Running it

Each app installs and runs on its own (no root `package.json`).

**Mobile app** (Expo SDK 58, runs in Expo Go on iOS and Android; talks to the real backend by
default, on mock data only when asked or when no backend address is known, and then says so on
screen; see [mobile/AGENTS.md](mobile/AGENTS.md)):

```bash
cd mobile && npm install && npx expo start
```

**Backend** and **dashboard**: see [backend/AGENTS.md](backend/AGENTS.md) and
[dashboard/AGENTS.md](dashboard/AGENTS.md).

Secrets: copy `backend/.env.example` to `backend/.env` and add your `FAL_KEY` (and the team's
`DATABASE_URL`, so the phone and the dashboard share one database). No key is needed in the
frontends, and no key is committed to this repository.

## Models used and why

Details, measurements and prompts: [docs/PIPELINE.md](docs/PIPELINE.md).

| Step | fal model | Why |
| ---- | --------- | --- |
| Verify, classify, severity and duplicate check (one call) | `google/gemini-3.8-flash` via `openrouter/router/vision` (fallback `google/gemini-2.5-flash`) | One vision call does all four decisions; its reasoning catches AI-generated photos that 2.5-flash missed |
| Privacy: NSFW gate | `fal-ai/imageutils/nsfw` | Cheapest check before anything reaches the public map |
| Privacy: faces and licence plates | `fal-ai/sam-3/image` (prompts `face`, `license plate`), blurred locally with sharp | Text-prompted segmentation without a custom detector; blurring locally is free. Fails closed: the photo stays private on any error |
| Voice note to text | `fal-ai/elevenlabs/speech-to-text/scribe-v2` (Turkish) | Accurate Turkish transcription for the report note |

## Team

- Vildan: backend, fal pipeline, API contract
- Barış: municipality dashboard
- Kamil Berkay Çetin: citizen mobile app
