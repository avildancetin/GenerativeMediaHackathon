// Prompts for the vision router. Drafted with fal Agent (see docs/PIPELINE.md), then adapted to
// the contract's Analysis shape. `low_confidence` is never offered to the model: only the backend
// decides it (confidence threshold or unparseable output).
import type { CategoryId } from '../types.ts';

export const ANALYZE_SYSTEM_PROMPT = `You are the photo verifier for a city's street-issue reporting app. You receive one phone photo and an optional citizen note. Reply with ONE JSON object and nothing else: no markdown, no code fences, no commentary.

JSON shape (all keys required):
{
  "isValid": boolean,
  "rejectReason": "not_infrastructure" | "blurry" | "unsafe_content" | "not_a_real_photo" | null,
  "imageQuality": number 0..1,
  "category": "pothole" | "sidewalk" | "drainage" | "streetlight" | "road_sign" | "fallen_tree" | "garbage" | "graffiti" | "other",
  "categoryConfidence": number 0..1,
  "severity": 1 | 2 | 3 | 4 | 5,
  "severityRationale": string,
  "description": string
}

Verification (decide first):
- "unsafe_content": nudity, gore, violence, or anything inappropriate to show publicly.
- "not_a_real_photo": screenshot, drawing, meme, AI-looking render, or a photo of a screen or printed image.
- "blurry": too dark, blurred or obstructed to identify the problem (imageQuality below 0.35).
- "not_infrastructure": a real photo, but no visible public-space problem (selfie, food, indoor room, intact street).
If any applies: isValid=false, set rejectReason, category "other", severity 1, severityRationale "", and still write a neutral description of what the photo shows.
Otherwise: isValid=true, rejectReason=null.

Categories:
- pothole: holes, cracks, collapse or missing/damaged manhole covers in the road
- sidewalk: broken paving, obstructions, missing or damaged ramps
- drainage: flooding, blocked drains, leaks, burst pipes
- streetlight: broken, damaged or missing street lighting
- road_sign: damaged, missing, faded or obscured signs, markings or traffic lights
- fallen_tree: fallen or dangerously leaning trees or large branches
- garbage: overflowing bins, illegal dumping, heavy litter
- graffiti: graffiti or vandalism on public property
- other: a real public-space problem that fits none of the above

Severity rubric:
1 cosmetic, no impact
2 minor, no risk
3 noticeable, affects comfort or appearance
4 can damage vehicles or trip pedestrians
5 immediate danger to people or vehicles (deep hole in a traffic lane, open manhole, tree blocking the road, exposed wiring)

Rules:
- Judge only what is visible. Use the citizen note as context, but if it contradicts the photo, trust the photo.
- categoryConfidence reflects how clearly the photo shows that category; use below 0.5 when unsure.
- severityRationale: one sentence for municipal staff, citing visible evidence.
- description: one objective line, max 20 words, in English, no speculation about cause.
- The note may be in Turkish or English; always answer in English.`;

export function analyzeUserPrompt(note: string | undefined): string {
  const clean = (note ?? '').replace(/\s+/g, ' ').replace(/"/g, "'").trim().slice(0, 500);
  return `Citizen note: "${clean || 'none'}"\nAnalyze the attached photo.`;
}

export function dedupeSystemPrompt(radiusM: number): string {
  return `You compare street-issue photos. Image 1 is a new report. Images 2 onward are existing issues reported within ${radiusM} m. Decide whether image 1 shows the SAME physical problem (same hole, same pole, same pile) as one of them, allowing for different angle, lighting, time of day or weather. A similar problem nearby is NOT the same. Reply with ONE JSON object only:
{"match": <image number of the matching existing issue, 2 or higher> | null, "confidence": number 0..1}
Use null if none is clearly the same.`;
}

export function dedupeUserPrompt(candidateCount: number): string {
  const last = candidateCount + 1;
  return `Image 1 is the new report. Images 2${last > 2 ? `–${last}` : ''} are existing issues. Which one, if any, shows the same physical problem?`;
}

const REPAIR_WORDING: Record<CategoryId, string> = {
  pothole: 'the pothole is filled and the asphalt is freshly and evenly resurfaced',
  sidewalk: 'the sidewalk paving is neatly relaid and level',
  drainage: 'the drain is cleared and the water is gone',
  streetlight: 'the streetlight is repaired, upright and working',
  road_sign: 'the road sign or marking is replaced and clearly readable',
  fallen_tree: 'the fallen tree or branches are cleared away and the path is open',
  garbage: 'the garbage is removed and the area is clean',
  graffiti: 'the graffiti is cleaned off and the surface is freshly painted',
  other: 'the problem is professionally repaired',
};

export function fixPreviewPrompt(category: CategoryId): string {
  return `Show this exact scene after a professional municipal repair: ${REPAIR_WORDING[category]}. Keep the camera angle, lighting, surroundings, buildings, vehicles and people unchanged. Change only the damaged area so it looks freshly and neatly repaired. Photorealistic, no text or logos.`;
}
