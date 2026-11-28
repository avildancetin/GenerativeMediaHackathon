// Stage 5 (optional, async): generative "after repair" image for NEW issues only.
// Runs after the citizen already has their verdict, so it never adds to perceived latency.
import { config } from '../config.ts';
import { publish } from '../events.ts';
import { NOTE_TR } from '../tr.ts';
import { withFreshPriority } from '../rules.ts';
import { store } from '../store.ts';
import type { Issue } from '../types.ts';
import { callImageEdit } from './fal.ts';
import { fixPreviewPrompt } from './prompts.ts';

export function scheduleFixPreview(issue: Issue, reportId: string) {
  if (config.mode !== 'fal' || !config.pipeline.enableFixPreview) return;
  void runFixPreview(issue, reportId);
}

async function runFixPreview(issue: Issue, reportId: string) {
  const prompt = fixPreviewPrompt(issue.category);
  for (const endpoint of [config.models.fixPreview, config.models.fixPreviewFallback]) {
    try {
      const { url, ms } = await callImageEdit({ endpoint, prompt, imageUrl: issue.coverPhotoUrl });
      await store.appendStage(reportId, { stage: 'fix_preview', ms, model: endpoint, note: NOTE_TR.fixPreview });
      // Same lock as every other issue writer, so a status change made meanwhile is not overwritten.
      const next = await store.withDedupeLock(async () => {
        const current = await store.getIssue(issue.id);
        if (!current) return undefined;
        const updated = { ...current, fixPreviewUrl: url };
        await store.upsertIssue(updated);
        return updated;
      });
      if (next) publish({ type: 'issue.updated', change: 'fix_preview', issue: withFreshPriority(next) });
      console.log(`[fix_preview] ${issue.id} via ${endpoint} in ${ms} ms`);
      return;
    } catch (err) {
      console.warn(`[fix_preview] ${endpoint} failed for ${issue.id}: ${(err as Error).message}`);
    }
  }
}
