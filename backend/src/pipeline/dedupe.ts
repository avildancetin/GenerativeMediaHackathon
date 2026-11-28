// Stage 3: geo prefilter (free) → visual check only when candidates exist.
import { z } from 'zod';
import { config } from '../config.ts';
import { distanceM } from '../rules.ts';
import type { CategoryId, GeoPoint, Issue } from '../types.ts';
import { callVision, extractJson } from './fal.ts';
import { dedupeSystemPrompt, dedupeUserPrompt } from './prompts.ts';
import type { StageResult } from './analyze.ts';

export interface Candidate {
  issue: Issue;
  distanceM: number;
}

export interface DedupeDecision {
  match: Candidate | null;
  candidates: Candidate[];
}

/** Open / in-progress issues of the same category within the radius, nearest first. */
export function geoCandidates(issues: readonly Issue[], category: CategoryId, at: GeoPoint): Candidate[] {
  return issues
    .filter((i) => i.category === category && (i.status === 'open' || i.status === 'in_progress'))
    .map((issue) => ({ issue, distanceM: distanceM(at, issue.location) }))
    .filter((c) => c.distanceM <= config.pipeline.dedupeRadiusM)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, config.pipeline.dedupeMaxCandidates);
}

const DedupeOutput = z.object({
  match: z.coerce.number().int().nullable(),
  confidence: z.coerce.number().min(0).max(1),
  reason: z.string().optional(),
});

export async function dedupeWithFal(
  photoUrl: string,
  candidates: Candidate[],
): Promise<StageResult<DedupeDecision>> {
  if (candidates.length === 0) return { value: { match: null, candidates }, note: 'no issues nearby' };
  const model = config.models.dedupe;
  try {
    const res = await callVision({
      model,
      systemPrompt: dedupeSystemPrompt(config.pipeline.dedupeRadiusM),
      prompt: dedupeUserPrompt(candidates.length),
      imageUrls: [photoUrl, ...candidates.map((c) => c.issue.coverPhotoUrl)],
      maxTokens: 150,
      timeoutMs: config.pipeline.dedupeTimeoutMs,
    });
    const out = DedupeOutput.parse(extractJson(res.text));
    // Image 1 is the new photo, so image N maps to candidates[N - 2].
    const hit = out.match !== null ? candidates[out.match - 2] : undefined;
    const match = hit && out.confidence >= config.pipeline.dedupeMinConfidence ? hit : null;
    return {
      value: { match, candidates },
      model,
      costUsd: res.costUsd,
      note:
        (match
          ? `matched ${match.issue.id} (${Math.round(match.distanceM)} m, conf ${out.confidence.toFixed(2)})`
          : `${candidates.length} nearby, none the same${hit ? ` (best conf ${out.confidence.toFixed(2)})` : ''}`) +
        (out.reason ? `: ${out.reason}` : ''),
    };
  } catch (err) {
    // Failing open (new issue) is safer than merging into the wrong one; staff can merge later.
    console.warn(`[dedupe] ${model} failed: ${(err as Error).message}`);
    return {
      value: { match: null, candidates },
      model,
      note: `check failed, kept as new issue (${candidates.length} nearby)`,
    };
  }
}
