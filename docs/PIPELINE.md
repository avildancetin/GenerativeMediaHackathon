# Vision pipeline on fal

Owner: Vildan. This file doubles as the script for the "which models and why" part of the demo
video, so keep the **Decisions** table at the bottom current.

## Stages

```
photo + GPS
   │
   ▼
1. upload      sharp: upright, ≤ 1024 px, JPEG, EXIF (incl. GPS) stripped → fal storage (PRIVATE url,
   │           only the models see it)
   ▼
   geo prefilter (free): up to 3 open issues of ANY category within ~40 m, with their photos
   │
   ▼
2. analyze     ONE structured VLM call with [new photo, candidate photos…]:
   │           verify + classify + severity + "same physical problem as image N, or none?"
   │           ──► rejected? stop, tell user why
   ▼
3. priority    merge (only if same category and confidence ≥ 0.7) or create → priority score
   │
   ▼  respond to the phone here (one vision round trip)
   │
4. privacy     (async) NSFW filter ∥ SAM-3 "face" ∥ SAM-3 "license plate" → blur boxes in Node (sharp)
   │           → upload the blurred copy → report.photoStatus "public", issue cover, `photo_ready` event.
   │           Any failure or NSFW hit ⇒ "withheld" (fail closed): the photo is never published.
   ▼
5. fix preview (optional, async) image-edit model renders the BLURRED cover "after repair"

   voice note: POST /api/transcribe → ElevenLabs Scribe v2 (Turkish) → text for the note field
```

Why this shape:

- **One call instead of two** for analyze and dedupe: the candidate photos ride along in the same
  request, so a report with a neighbour no longer waits for a second VLM round trip (with a
  reasoning model that was ~7–9 s each). The candidates are chosen before the category is known, so
  they are of any category; a match only counts when the categories agree.
- **Geo before vision** for duplicates: most reports have no neighbour, so most calls carry one photo.
- **Smaller photos**: 1024 px long edge is plenty for classification and cuts image tokens and upload
  time; it also removes the phone's EXIF GPS and device data before anything is stored.
- **Privacy off the critical path, but fail closed**: the citizen gets the verdict without waiting
  for blurring; the public map only ever sees a photo that passed the NSFW filter and was blurred.
- **Generative step off the critical path**: the citizen never waits for image generation.

Every stage records `ms`, `model` and `costUsd` into `report.pipeline.stages` (see contract). The
dashboard shows averages: that is our evidence for the judging criterion on cost/speed trade-offs.

## fal endpoints (schemas checked on 2026-11-28)

| Use | Endpoint | Input (key fields) | Output |
| --- | -------- | ------------------ | ------ |
| Analyze + dedupe (VLM router) | `openrouter/router/vision` | `model`, `prompt`, `system_prompt`, `image_urls[]`, `temperature`, `max_tokens`, `reasoning` (bool) | `output` (string), `usage.cost` |
| Fix preview (image edit) | `google/nano-banana-2.1/edit` (fallback `fal-ai/flux-2/klein/9b/edit`) | `prompt`, `image_urls[]` | `images[].url` |
| Face / plate segmentation | `fal-ai/sam-3/image` | `image_url`, `prompt` (text), `return_multiple_masks`, `max_masks`, `include_boxes`, `include_scores` | `masks[]`, `boxes[]` ([cx, cy, w, h] normalised), `scores[]` |
| NSFW gate | `fal-ai/imageutils/nsfw` | `image_url` | `nsfw_probability` |
| Voice note → text | `fal-ai/elevenlabs/speech-to-text/scribe-v2` | `audio_url`, `language_code` (`tur`), `diarize`, `tag_audio_events`, `keyterms[]` (+30 %) | `text`, `words[]` |
| Depth (pothole depth cue, not used) | `fal-ai/imageutils/depth` | `image_url` | depth map |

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
- `temperature: 0` (we want repeatable decisions). The router has no JSON-schema mode, so the
  "structured output" is the schema in the system prompt plus zod validation and a retry.
- Reasoning: the router only has an on/off switch, and `google/gemini-3.8-flash` refuses `reasoning:
  false` ("Reasoning is mandatory"). We keep it: with reasoning it caught AI-generated photos that
  2.5-flash missed. The fallback (2.5-flash) runs with reasoning off.
- Every image is labelled in the user message ("Image 1: the NEW photo", "Image 2: EXISTING issue,
  category …, 12 m away"). Without the labels the old separate dedupe call answered null even for two
  identical photos.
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

## Decisions

| Step | Model / endpoint | Why (speed / cost / quality) | Measured avg ms | Avg $ |
| ---- | ---------------- | ---------------------------- | --------------- | ----- |
| analyze + dedupe | `google/gemini-3.8-flash` via `openrouter/router/vision` (fallback `google/gemini-2.5-flash`) | One call for verify, classify, severity and the duplicate check; reasoning caught AI-generated photos 2.5-flash missed | ~7–9 s (single photo, before this change) | ~$0.0034 per call |
| privacy: NSFW | `fal-ai/imageutils/nsfw` | Cheapest possible gate before anything goes on the public map | measure | ~$0.001 |
| privacy: blur | `fal-ai/sam-3/image`, prompts `face`, `license plate`; blur in Node with sharp | Text-prompted segmentation finds faces and plates without a custom detector; blurring locally is free | measure | $0.005 × 2 |
| voice note | `fal-ai/elevenlabs/speech-to-text/scribe-v2`, `tur`, no diarization, no audio tags | Accurate Turkish; one speaker, and event tags would end up in the note. Keyterms off (+30 % price) | measure | $0.008 / audio min |
| fix preview | `google/nano-banana-2.1/edit` (off by default) | Off the critical path; runs on the blurred cover | – | – |
