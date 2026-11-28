// Duplicate check, part 1 (free): geo prefilter. Part 2 happens inside the analyze call: the photos
// of these candidates go into the same vision request as the new photo (see analyze.ts).
//
// Measured on fal with the old separate dedupe call: the first wording ("Image 1 is a new report…
// Images 2 onward…") answered null even for two identical photos. Labelling every image in the user
// message (analyzeUserPrompt) and asking for a reason fixed it; the single call keeps both.
import { config } from '../config.ts';
import { distanceM } from '../rules.ts';
import type { CategoryId, GeoPoint, Issue } from '../types.ts';
import { NOTE_TR } from '../tr.ts';

export interface Candidate {
  issue: Issue;
  distanceM: number;
  /** The photo the model compares against (public cover, or the private one while it is processed). */
  photoUrl: string;
}

export interface DedupeDecision {
  match: Candidate | null;
  candidates: Candidate[];
  /** Stage note fragment (Turkish). */
  note: string;
}

/**
 * Photos of issues still in the privacy check are not public yet (coverPhotoUrl ""), but a second
 * report of the same pothole a few seconds later must still merge. Their private URL is kept here,
 * in memory only, until the check finishes.
 */
const pendingPhotos = new Map<string, string>();
export const setPendingPhoto = (issueId: string, url: string) => pendingPhotos.set(issueId, url);
export const clearPendingPhoto = (issueId: string) => pendingPhotos.delete(issueId);

/** fal must be able to fetch it: no local mock uploads, no SVG seed placeholders. */
function usablePhoto(url: string | undefined): url is string {
  return !!url && /^https:\/\//.test(url) && !/\.svg(\?|$)/i.test(url);
}

/**
 * Open / in-progress issues of ANY category within the radius, nearest first, at most N. Any
 * category, because the category is only known after the call that also does the comparison; a
 * match is accepted only if the categories agree (decideMatch). In mock mode photos are not needed.
 */
export function nearbyCandidates(issues: readonly Issue[], at: GeoPoint, requirePhoto: boolean): Candidate[] {
  return issues
    .filter((i) => i.status === 'open' || i.status === 'in_progress')
    .map((issue) => ({ issue, distanceM: distanceM(at, issue.location), photoUrl: issue.coverPhotoUrl || pendingPhotos.get(issue.id) || '' }))
    .filter((c) => c.distanceM <= config.pipeline.dedupeRadiusM && (!requirePhoto || usablePhoto(c.photoUrl)))
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, config.pipeline.dedupeMaxCandidates);
}

/**
 * The model's answer → merge or not. Image N is candidates[N - 2]. Failing open (new issue) is
 * safer than merging into the wrong one; staff can merge later.
 */
export function decideMatch(
  candidates: Candidate[],
  category: CategoryId,
  duplicateOf: number | null,
  confidence: number,
  reason?: string,
): DedupeDecision {
  if (candidates.length === 0) return { match: null, candidates, note: NOTE_TR.noneNearby };
  const hit = duplicateOf !== null ? candidates[duplicateOf - 2] : undefined;
  const sameCategory = !!hit && hit.issue.category === category;
  const match = hit && sameCategory && confidence >= config.pipeline.dedupeMinConfidence ? hit : null;
  const note = match
    ? NOTE_TR.matched(match.issue.id, Math.round(match.distanceM), confidence)
    : hit && !sameCategory
      ? NOTE_TR.otherCategory(hit.issue.id)
      : NOTE_TR.noneSame(candidates.length, hit ? confidence : undefined);
  return { match, candidates, note: note + (reason ? `: ${reason}` : '') };
}
