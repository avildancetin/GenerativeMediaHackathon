# Vision pipeline on fal

Owner: Person 1. This file doubles as the script for the "which models and why" part of the demo
video, so keep the **Decisions** table at the bottom current.

## Stages

```
photo + GPS
   │
   ▼
1. upload      fal.storage.upload(photo) → public URL used by every model below
   │
   ▼
2. analyze     ONE structured VLM call: verify + classify + severity  ──► rejected? stop, tell user why
   │
   ▼
3. dedupe      a) geo prefilter (free): open issues of same category within ~40 m
   │           b) only if candidates exist: VLM gets [new photo, candidate photos…]
   │              "which candidate shows the same physical problem, or none?"
   ▼
4. priority    pure function (docs/API_CONTRACT.md) → create or update the issue
   │
   ▼  respond to the phone here (target < 4 s end to end)
   │
5. fix preview (optional, async) image-edit model renders the spot "after repair" for new issues
```

Why this shape:

- **One call instead of three** for verify/classify/severity: one round-trip, one image upload to the
  model, lower latency and cost. Split later only if one task needs a different model.
- **Geo before vision** for duplicates: most reports have no neighbour, so most reports pay for one
  VLM call only. The visual check runs only when it can change the outcome.
- **Generative step off the critical path**: the citizen never waits for image generation.

Every stage records `ms`, `model` and `costUsd` into `report.pipeline.stages` (see contract). The
dashboard shows averages: that is our evidence for the judging criterion on cost/speed trade-offs.

## fal endpoints (schemas checked on 2026-11-28)

| Use | Endpoint | Input (key fields) | Output |
| --- | -------- | ------------------ | ------ |
| Analyze + dedupe (VLM router) | `openrouter/router/vision` | `model`, `prompt`, `system_prompt`, `image_urls[]`, `temperature`, `max_tokens` | `output` (string), `usage.cost` |
| Fix preview (image edit) | `fal-ai/nano-banana/edit` | `prompt`, `image_urls[]` | `images[].url` |
| Pothole area / mask (severity evidence) | `fal-ai/sam-3/image` | `image_url`, `prompt` (text), `point_prompts`, `box_prompts` | masks |
| Object boxes | `fal-ai/moondream3-preview/detect`, `fal-ai/florence-2-large/object-detection` | `image_url`, `prompt` | boxes |
| Depth (pothole depth cue) | `fal-ai/imageutils/depth` | `image_url` | depth map |
| NSFW gate | `fal-ai/imageutils/nsfw` | `image_url` | score |
| Voice note → text | `fal-ai/wizper` | `audio_url`, `task`, `language` | text |

Model names for the VLM router (from the endpoint's own examples): `google/gemini-2.5-flash`,
`google/gemini-3.8-flash`, `anthropic/claude-sonnet-5`, `openai/gpt-6-sol`, `qwen/qwen3.8-max-0902`, …
Start with a fast "flash" model; compare 2–3 in the Sandbox on our own test photos.

Schema of any endpoint, straight from fal:

```bash
curl -sSL "https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=openrouter/router/vision"
```

## Prompting notes

- Ask for **JSON only** matching the `Analysis` shape, with the category list and the 1–5 severity
  rubric spelled out in the system prompt. Validate with zod; on parse failure retry once, then
  reject as `low_confidence`.
- `temperature: 0` for analyze and dedupe (we want repeatable decisions).
- Severity rubric example: 1 cosmetic · 2 minor, no risk · 3 noticeable, affects comfort ·
  4 can damage vehicles or trip pedestrians · 5 immediate danger (deep hole in lane, open manhole,
  fallen tree blocking road).

## Ask fal Agent first (fal.ai/agent)

Paste this before writing pipeline code, then record its answer under **Decisions**:

> I'm building a civic reporting app. Residents upload a phone photo of a street problem (pothole,
> broken sidewalk, blocked drain, broken streetlight, damaged sign, fallen tree, illegal dumping,
> graffiti). For each photo I need, in under 3 seconds total: (1) verify it's a real, sharp, outdoor
> photo of public infrastructure (reject selfies, screenshots, NSFW); (2) classify it into one of those
> categories with a confidence; (3) estimate severity 1–5 with a one-sentence rationale; (4) decide if it
> shows the same physical problem as 1–3 earlier photos taken within 40 m. Output must be strict JSON.
> Cost should stay under $0.005 per report. Optionally, after responding, generate an "after repair"
> image of the same scene. Which fal models should I use for each step, should I combine steps into
> one call, and should I use the Workflows API or call Model APIs directly?

## Decisions (fill in as we go)

| Step | Model / endpoint | Why (speed / cost / quality) | Measured avg ms | Avg $ |
| ---- | ---------------- | ---------------------------- | --------------- | ----- |
| analyze |  |  |  |  |
| dedupe |  |  |  |  |
| fix preview |  |  |  |  |
