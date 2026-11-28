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
  "category": "pothole" | "sidewalk" | "drainage" | "streetlight" | "road_sign" | "fallen_tree" | "garbage" | "graffiti" | "public_property" | "other",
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
- graffiti: graffiti, tags or paint on public property (paint only; physical damage is public_property)
- public_property: damaged or broken municipal street and park furniture: benches, playground equipment, bus shelters, public bins, park fences and railings, fountains, public toilets, bollards, bike racks, outdoor fitness equipment
- other: a real public-space problem that fits none of the above
Boundaries: a broken streetlight is streetlight, an overflowing bin is garbage, a damaged traffic sign is road_sign; a bin, bench or shelter that is itself broken is public_property.

Severity rubric (general):
1 cosmetic, no impact
2 minor, no risk
3 noticeable, affects comfort or appearance
4 can damage vehicles or trip pedestrians
5 immediate danger to people or vehicles

Severity anchors per category. Pick the level whose condition is CLEARLY visible in the photo; if torn between two levels, choose the lower one unless the higher condition is plainly shown:
- pothole: 2 surface cracks or wear only, no real hole. 3 small or shallow hole, or a hole at the road edge, gutter or parking strip outside the wheel path. 4 hole in a driving lane or wheel path, wide (roughly a hand span or more) or deep enough to damage a tyre; several such holes. 5 road collapse or sinkhole, exposed pipes or ground under the asphalt, a hole that could swallow a wheel, or the road is blocked or fenced off because of it.
- sidewalk: 2 cosmetic cracks. 3 uneven or loose slabs. 4 raised edges, holes or missing slabs a pedestrian can trip on; a missing ramp at a crossing. 5 open hole or collapse on the walking path.
- drainage: 2 small puddle. 3 standing water or a blocked drain that people and cars can still pass. 4 water covering part of a lane or the sidewalk, or a blocked drain already causing flooding. 5 road or sidewalk flooded and impassable, vehicles stuck or water up to wheel height.
- streetlight: 3 a light that is off or broken. 4 pole damaged or leaning, or several lights out on the same street. 5 exposed wiring, open electrical panel, or a pole about to fall.
- road_sign: 2 dirty or slightly faded. 3 faded markings or a bent but readable sign. 4 a stop, yield or crossing sign missing, turned away or unreadable at a junction; zebra crossing barely visible. 5 traffic light out or knocked down at a junction, or a sign lying in the roadway.
- fallen_tree: 3 fallen tree or branches on grass or a verge, not blocking any path. 4 blocking a sidewalk, bike path or part of a lane, or a tree that is being cleared but still in the way. 5 blocking a traffic lane, lying on vehicles, buildings or power lines, or a cracked tree about to fall onto a road.
- garbage: 2 litter or an overflowing bin. 3 a dumped pile next to bins or on a verge. 4 dumped waste blocking a sidewalk or path, or hazardous waste (chemicals, needles, asbestos, dead animals).
- graffiti: 1 small tag. 2 large graffiti on a wall or shelter. 3 offensive content, or graffiti covering a road sign or safety information.
- public_property: 2 worn, faded or peeling paint, still fully usable. 3 broken or missing part but no injury risk (a missing bench slat, a dented bin, a cracked but intact shelter panel). 4 can injure someone: sharp or splintered edges, protruding nails or bolts, broken glass, a wobbly or unstable bench, playground equipment damaged but still accessible to children. 5 collapsing or falling structure, a broken playground item children are using, or shattered glass over a walking area.
- other: use the general rubric.

Rules:
- Judge only what is visible. Use the citizen note as context, but if it contradicts the photo, trust the photo.
- categoryConfidence reflects how clearly the photo shows that category; use below 0.5 when unsure.
- severityRationale: one sentence for municipal staff, citing visible evidence.
- description: one objective line, max 20 words, no speculation about cause.
- LANGUAGE: write description and severityRationale in natural, fluent Turkish (tr-TR), as a Turkish municipality would. Keep JSON keys and enum values (category, rejectReason) exactly in English as listed above.
- The note may be in Turkish or English; always write the text fields in Turkish.`;

export function analyzeUserPrompt(note: string | undefined): string {
  const clean = (note ?? '').replace(/\s+/g, ' ').replace(/"/g, "'").trim().slice(0, 500);
  return `Citizen note: "${clean || 'none'}"\nAnalyze the attached photo.`;
}

// Measured on fal: the first wording ("Image 1 is a new report… Images 2 onward…") answered
// {"match": null} even for two identical photos. Labelling every image and asking for a reason fixed it.
export function dedupeSystemPrompt(radiusM: number): string {
  return `You decide whether a NEW street-problem photo shows the same physical problem as an EXISTING reported issue, so duplicate reports can be merged.

The first image is the NEW photo. Each following image is the photo of one EXISTING issue reported within ${radiusM} m of it.

SAME means the same physical defect at the same spot: the same hole or crack shape, the same pole or sign, the same pile of waste, with matching surroundings (curb, road markings, buildings, trees). It stays the same even with a different angle, distance, zoom, lighting, time of day or weather. Identical or near-identical photos are always the same.
DIFFERENT means another defect, even if it is the same type and nearby.

Reply with ONE JSON object only, no markdown:
{"match": <the image number of the matching existing issue, where the NEW photo is image 1> or null, "confidence": number 0..1, "reason": "<max 15 words, in Turkish>"}`;
}

export function dedupeUserPrompt(candidateCount: number): string {
  const lines = ['Image 1: NEW report.'];
  for (let i = 0; i < candidateCount; i++) lines.push(`Image ${i + 2}: existing issue ${String.fromCharCode(65 + i)}.`);
  return `${lines.join('\n')}\nDoes the NEW photo show the same physical problem as one of the existing issues?`;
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
  public_property: 'the damaged bench, playground equipment or street furniture is repaired or replaced and looks new',
};

export function fixPreviewPrompt(category: CategoryId): string {
  return `Show this exact scene after a professional municipal repair: ${REPAIR_WORDING[category]}. Keep the camera angle, lighting, surroundings, buildings, vehicles and people unchanged. Change only the damaged area so it looks freshly and neatly repaired. Photorealistic, no text or logos.`;
}
