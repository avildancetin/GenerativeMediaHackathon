// Stage 2: ONE structured VLM call does verify + classify + severity.
import { z } from 'zod';
import { config } from '../config.ts';
import { CATEGORY_IDS, type Analysis, type Severity } from '../types.ts';
import { ANALYZE_SYSTEM_PROMPT, analyzeUserPrompt } from './prompts.ts';
import { callVision, extractJson, TimeoutError } from './fal.ts';
import { ANALYSIS_FAILED_DESCRIPTION, NOTE_TR } from '../tr.ts';

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

const ModelAnalysis = z.object({
  isValid: z.boolean(),
  rejectReason: z
    .enum(['not_infrastructure', 'blurry', 'unsafe_content', 'not_a_real_photo'])
    .nullable()
    .optional(),
  imageQuality: z.number().transform(clamp01),
  // Unknown category strings fall back to "other" rather than failing the whole report.
  // Unknown strings fall back to "other"; a stray "graffiti" (removed category) means public_property.
  category: z.string().transform((c) => (c === 'graffiti' ? 'public_property' : (CATEGORY_IDS as readonly string[]).includes(c) ? c : 'other')),
  categoryConfidence: z.number().transform(clamp01),
  severity: z.coerce.number().transform((s) => Math.min(5, Math.max(1, Math.round(s))) as Severity),
  severityRationale: z.string().default(''),
  description: z.string().default(''),
});

export interface StageResult<T> {
  value: T;
  model?: string;
  costUsd?: number;
  note?: string;
}

/** Applies backend-only rules on top of the model output. */
export function finalizeAnalysis(raw: z.infer<typeof ModelAnalysis>): Analysis {
  const a: Analysis = {
    isValid: raw.isValid,
    imageQuality: raw.imageQuality,
    category: raw.category as Analysis['category'],
    categoryConfidence: raw.categoryConfidence,
    severity: raw.severity,
    severityRationale: raw.severityRationale,
    description: raw.description,
  };
  if (!raw.isValid) {
    a.rejectReason = raw.rejectReason ?? 'not_infrastructure';
  } else if (raw.categoryConfidence < config.pipeline.minConfidence) {
    a.isValid = false;
    a.rejectReason = 'low_confidence';
  }
  return a;
}

export const lowConfidence = (description: string): Analysis => ({
  isValid: false,
  rejectReason: 'low_confidence',
  imageQuality: 0,
  category: 'other',
  categoryConfidence: 0,
  severity: 1,
  severityRationale: '',
  description,
});

/** One attempt with a given model, no retries. Used by scripts/bench.ts to compare models. */
export async function analyzeOnce(model: string, photoUrl: string, note?: string) {
  const res = await callVision({
    model,
    systemPrompt: ANALYZE_SYSTEM_PROMPT,
    prompt: analyzeUserPrompt(note),
    imageUrls: [photoUrl],
    maxTokens: 300,
    timeoutMs: 30_000, // measure the real tail instead of cutting it off
  });
  const parsed = ModelAnalysis.safeParse(extractJson(res.text));
  return { ...res, analysis: parsed.success ? finalizeAnalysis(parsed.data) : null, raw: res.text };
}

/**
 * Primary model, retry once on unparseable output; on timeout or a second failure, one attempt
 * with the fallback model. If everything fails the report is rejected as low_confidence.
 */
export async function analyzeWithFal(photoUrl: string, note?: string): Promise<StageResult<Analysis>> {
  const attempts = [config.models.analyze, config.models.analyze, config.models.analyzeFallback];
  let cost = 0;
  let lastError = '';
  const tried: string[] = [];

  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i]!;
    // After a timeout, skip the same-model retry and go straight to the fallback.
    if (i === 1 && lastError.startsWith('timeout')) continue;
    tried.push(model);
    try {
      const res = await callVision({
        model,
        systemPrompt: ANALYZE_SYSTEM_PROMPT,
        prompt: analyzeUserPrompt(note),
        imageUrls: [photoUrl],
        maxTokens: 300,
        timeoutMs: config.pipeline.analyzeTimeoutMs,
      });
      cost += res.costUsd ?? 0;
      const parsed = ModelAnalysis.safeParse(extractJson(res.text));
      if (!parsed.success) throw new Error(`schema: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
      const analysis = finalizeAnalysis(parsed.data);
      return {
        value: analysis,
        model,
        costUsd: cost,
        note: analysis.isValid
          ? NOTE_TR.analyzed(analysis.category, analysis.severity)
          : NOTE_TR.rejected(analysis.rejectReason!),
      };
    } catch (err) {
      lastError = err instanceof TimeoutError ? `timeout: ${err.message}` : String((err as Error).message ?? err);
      console.warn(`[analyze] ${model} attempt ${i + 1} failed: ${lastError}`);
    }
  }
  return {
    value: lowConfidence(ANALYSIS_FAILED_DESCRIPTION),
    model: tried.join(' → '),
    costUsd: cost,
    note: NOTE_TR.analyzeFailed(lastError),
  };
}
