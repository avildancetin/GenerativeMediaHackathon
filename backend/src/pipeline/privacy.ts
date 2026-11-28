// Stage 4 (async, right after the citizen has their verdict): privacy gate before the public map.
//
//   NSFW filter (fal-ai/imageutils/nsfw)          ─┐
//   SAM-3 "face" (fal-ai/sam-3/image)              ├─ in parallel → blur boxes (sharp) → upload → publish
//   SAM-3 "license plate"                          ─┘
//
// Fail closed: the photo becomes public ONLY when every check answered and nothing was flagged. Any
// error, timeout, unreadable answer or an NSFW hit leaves it `withheld` (private, photoUrl ""). The
// issue itself stays valid either way. The unchecked original is never served: in fal mode it sits
// at an unguessable fal storage URL that only the backend and the models see; in mock mode it is a
// local file outside /uploads.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { config } from '../config.ts';
import { publish } from '../events.ts';
import { withFreshPriority } from '../rules.ts';
import { store } from '../store.ts';
import { NOTE_TR } from '../tr.ts';
import type { Issue, PhotoStatus, PipelineStage } from '../types.ts';
import { clearPendingPhoto } from './dedupe.ts';
import { callFal, TimeoutError, uploadToFal } from './fal.ts';
import { scheduleFixPreview } from './fixPreview.ts';
import { blurBoxes, type NormBox } from './image.ts';
import { uploadLocal } from './mock.ts';

export interface PrivacyJob {
  reportId: string;
  /** The issue the report created or joined. */
  issueId: string;
  /** This report opened the issue (its photo may become the cover; fix preview runs after). */
  newIssue: boolean;
  /** Unchecked original: fal storage URL (fal mode) or file:// path (mock). Never published. */
  privateUrl: string;
  /** The same photo, already shrunk to photoMaxPx JPEG. */
  bytes: Uint8Array;
  note?: string;
}

type Outcome =
  | { status: 'public'; url: string; blurred: number; costUsd: number; model: string }
  | { status: 'withheld'; note: string; costUsd: number; model: string };

export function schedulePrivacy(job: PrivacyJob) {
  void runPrivacy(job).catch((err) => console.error('[privacy] crashed', err));
}

async function runPrivacy(job: PrivacyJob) {
  const started = Date.now();
  let outcome: Outcome;
  try {
    outcome = await withTimeout(config.mode === 'fal' ? checkWithFal(job) : checkMock(job), config.pipeline.privacyTimeoutMs);
  } catch (err) {
    const why = err instanceof TimeoutError ? 'zaman aşımı' : String((err as Error).message ?? err);
    console.warn(`[privacy] ${job.reportId} withheld: ${why}`);
    outcome = { status: 'withheld', note: NOTE_TR.privacyFailed(why), costUsd: 0, model: privacyModels() };
  }

  const stage: PipelineStage = {
    stage: 'privacy',
    ms: Date.now() - started,
    model: outcome.model,
    ...(outcome.costUsd ? { costUsd: Math.round(outcome.costUsd * 1e6) / 1e6 } : {}),
    note: outcome.status === 'public' ? NOTE_TR.privacyPublic(outcome.blurred) : outcome.note,
  };
  const photoStatus: PhotoStatus = outcome.status;
  const photoUrl = outcome.status === 'public' ? outcome.url : '';
  await store.patchReportPhoto(job.reportId, { photoStatus, photoUrl }, stage);
  if (job.newIssue) clearPendingPhoto(job.issueId);
  console.log(`[privacy] ${job.reportId} ${photoStatus} in ${stage.ms} ms (${stage.note})`);
  if (outcome.status !== 'public') return;

  // The first public photo becomes the cover. Same lock as merges, so a concurrent merge is not lost.
  const issue = await store.withDedupeLock(async (): Promise<Issue | undefined> => {
    const current = await store.getIssue(job.issueId);
    if (!current || current.coverPhotoUrl) return current;
    const next = { ...current, coverPhotoUrl: outcome.url };
    await store.upsertIssue(next);
    return next;
  });
  if (!issue) return;
  publish({ type: 'issue.updated', change: 'photo_ready', issue: withFreshPriority(issue) });
  // The "after repair" preview edits the public (blurred) cover, so it can only start now.
  if (job.newIssue && issue.coverPhotoUrl === outcome.url) scheduleFixPreview(issue, job.reportId);
}

const privacyModels = () =>
  config.mode === 'fal' ? `${config.models.nsfw} + ${config.models.segment}` : 'mock';

async function checkWithFal(job: PrivacyJob): Promise<Outcome> {
  const timeoutMs = config.pipeline.privacyTimeoutMs;
  const prices = config.endpointPricesUsd;
  const model = privacyModels();
  // Background work: 'low' priority, so citizen-facing calls get the fal slots first.
  const [nsfw, ...segments] = await Promise.all([
    callFal<{ nsfw_probability?: number }>({
      endpoint: config.models.nsfw,
      input: { image_url: job.privateUrl },
      priority: 'low',
      timeoutMs,
    }),
    ...config.pipeline.blurPrompts.map((prompt) =>
      callFal<SegmentOutput>({
        endpoint: config.models.segment,
        input: {
          image_url: job.privateUrl,
          prompt,
          apply_mask: false,
          return_multiple_masks: true,
          max_masks: 32,
          include_scores: true,
          include_boxes: true,
        },
        priority: 'low',
        timeoutMs,
      }),
    ),
  ]);
  const costUsd = prices.nsfwPerImage + prices.segmentPerRequest * segments.length;

  const p = nsfw.data.nsfw_probability;
  if (typeof p !== 'number' || !Number.isFinite(p)) throw new Error('NSFW filtresi olasılık döndürmedi');
  if (p >= config.pipeline.nsfwMaxProbability) return { status: 'withheld', note: NOTE_TR.privacyNsfw(p), costUsd, model };

  const boxes = (await Promise.all(segments.map((s) => boxesFrom(s.data)))).flat();
  const blurred = await blurBoxes(job.bytes, boxes);
  const url = await uploadToFal(blurred, 'image/jpeg', `${job.reportId}-public.jpg`);
  return { status: 'public', url, blurred: boxes.length, costUsd, model };
}

interface SegmentOutput {
  masks?: { url?: string }[];
  boxes?: number[][];
  scores?: number[];
  metadata?: { box?: number[]; score?: number }[];
}

const isBox = (b: unknown): b is NormBox => Array.isArray(b) && b.length === 4 && b.every((n) => typeof n === 'number' && Number.isFinite(n));

/**
 * Detected regions as normalised boxes. Prefers the boxes SAM-3 returns; for a mask that came
 * without one, the box is measured from the mask image itself. Anything unreadable throws, so the
 * photo is withheld rather than published with an unblurred face.
 */
async function boxesFrom(out: SegmentOutput): Promise<NormBox[]> {
  const masks = out.masks ?? [];
  const n = Math.max(masks.length, out.boxes?.length ?? 0, out.metadata?.length ?? 0);
  const result: NormBox[] = [];
  for (let i = 0; i < n; i++) {
    const score = out.scores?.[i] ?? out.metadata?.[i]?.score;
    if (typeof score === 'number' && score < config.pipeline.blurMinScore) continue;
    const box = out.boxes?.[i] ?? out.metadata?.[i]?.box;
    if (isBox(box)) {
      // Boxes must be normalised [cx, cy, w, h] in 0..1. Anything else (pixels, xyxy) would be skipped
      // by the blur step and the face left visible, so treat it as unreadable: the photo is withheld.
      const [cx, cy, w, h] = box;
      if (![cx, cy, w, h].every((v) => v >= 0 && v <= 1) || w <= 0 || h <= 0) throw new Error('segmentasyon kutusu beklenen biçimde değil');
      result.push(box);
      continue;
    }
    const url = masks[i]?.url;
    if (!url) throw new Error('segmentasyon kutu ya da maske döndürmedi');
    const fromMask = await maskBox(url);
    if (fromMask) result.push(fromMask);
  }
  return result;
}

/** Bounding box of the white pixels of a mask image; null for an empty mask. */
async function maskBox(url: string): Promise<NormBox | null> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`maske indirilemedi (${res.status})`);
  const { data, info } = await sharp(Buffer.from(await res.arrayBuffer()))
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[y * info.width + x]! > 127) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const w = (maxX - minX + 1) / info.width;
  const h = (maxY - minY + 1) / info.height;
  return [minX / info.width + w / 2, minY / info.height + h / 2, w, h];
}

/**
 * Mock: no models, but the same flow (re-encode, publish to /uploads, events). Note keywords for
 * testing the app: "gizle" / "withhold" → withheld, "gizlilik hatası" / "privacy error" → failure.
 */
async function checkMock(job: PrivacyJob): Promise<Outcome> {
  await new Promise((r) => setTimeout(r, config.pipeline.mockLatencyMs * 2));
  const note = job.note ?? '';
  if (/gizlilik hatası|privacy error/i.test(note)) throw new Error('mock hata');
  if (/gizle|withhold/i.test(note)) return { status: 'withheld', note: NOTE_TR.privacyNsfw(0.9), costUsd: 0, model: 'mock' };
  const original = new Uint8Array(fs.readFileSync(fileURLToPath(job.privateUrl)));
  let bytes: Uint8Array = original;
  try {
    bytes = await blurBoxes(original, []); // clean JPEG re-encode, no metadata
  } catch {
    // tiny test files are not real images; publish them as they are (mock only)
  }
  const url = await uploadLocal(bytes, 'jpg', `${job.reportId}`);
  return { status: 'public', url, blurred: 0, costUsd: 0, model: 'mock' };
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new TimeoutError('privacy', ms)), ms);
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });
}
