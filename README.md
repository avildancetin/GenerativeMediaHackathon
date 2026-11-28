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

_To be filled in by each owner as their part lands. Each app installs and runs on its own._

```bash
# backend   (see backend/AGENTS.md)
# dashboard (see dashboard/AGENTS.md)
# mobile    (see mobile/AGENTS.md)
```

Secrets: copy `backend/.env.example` to `backend/.env` and add your `FAL_KEY`. No key is needed in
the frontends, and no key is committed to this repository.

## Models used and why

_To be filled in, see [docs/PIPELINE.md](docs/PIPELINE.md)._

| Step | fal model | Why |
| ---- | --------- | --- |
|      |           |     |

## Team

_Names here._
