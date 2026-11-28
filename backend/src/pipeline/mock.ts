// No-key mode: same shapes, no fal calls, zero cost. Deterministic so frontends can rely on it.
//
// Steering the mock from the app (put a keyword in the `note` field):
//   category: "pothole"/"çukur", "sidewalk"/"kaldırım", "drain"/"flood"/"rögar", "light"/"lamba",
//             "sign"/"tabela", "tree"/"ağaç", "garbage"/"çöp", "graffiti"
//   reject:   "selfie" → not_infrastructure, "blurry" → blurry, "screenshot" → not_a_real_photo,
//             "nsfw" → unsafe_content, "unsure" → low_confidence
// Without a keyword the category and severity are derived from a hash of the photo bytes.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.ts';
import { CATEGORY_LABELS, type Analysis, type CategoryId, type RejectReason, type Severity } from '../types.ts';
import type { StageResult } from './analyze.ts';
import type { Candidate, DedupeDecision } from './dedupe.ts';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = (base: number) => Math.round(base * (0.7 + Math.random() * 0.6));

export const UPLOADS_DIR = path.join(config.dataDir, 'uploads');

export async function uploadLocal(bytes: Uint8Array, ext: string, id: string): Promise<string> {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const file = `${id}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, file), bytes);
  await sleep(jitter(config.pipeline.mockLatencyMs * 0.15));
  return `${config.publicUrl}/uploads/${file}`;
}

const KEYWORDS: [RegExp, CategoryId][] = [
  [/pothole|çukur|cukur|asphalt|asfalt/i, 'pothole'],
  [/sidewalk|pavement|kaldırım|kaldirim/i, 'sidewalk'],
  [/drain|flood|water|rögar|rogar|su baskın|su baskin|logar/i, 'drainage'],
  [/light|lamp|lamba|aydınlatma/i, 'streetlight'],
  [/sign|tabela|levha|işaret/i, 'road_sign'],
  [/tree|branch|ağaç|agac|dal\b/i, 'fallen_tree'],
  [/garbage|trash|rubbish|dump|çöp|cop\b/i, 'garbage'],
  [/graffiti|grafiti|vandal/i, 'graffiti'],
];

const REJECTS: [RegExp, RejectReason, string][] = [
  [/selfie/i, 'not_infrastructure', 'A selfie of a person, no street problem visible.'],
  [/blurry|bulanık|bulanik/i, 'blurry', 'A blurred photo where no details can be made out.'],
  [/screenshot|ekran görüntüsü/i, 'not_a_real_photo', 'A screenshot of a phone screen.'],
  [/nsfw/i, 'unsafe_content', 'Content not suitable for a public map.'],
];

const DESCRIPTIONS: Record<CategoryId, string> = {
  pothole: 'Pothole in the asphalt of a city street lane.',
  sidewalk: 'Broken and uneven paving slabs on the sidewalk.',
  drainage: 'Blocked storm drain with standing water around it.',
  streetlight: 'Streetlight that appears broken or switched off.',
  road_sign: 'Damaged road sign, partly bent and hard to read.',
  fallen_tree: 'Large fallen branch lying across the pavement.',
  garbage: 'Pile of dumped household waste next to the bins.',
  graffiti: 'Graffiti sprayed on a public wall.',
  other: 'A public-space problem that needs inspection.',
};

const RATIONALES: Record<Severity, string> = {
  1: 'Cosmetic issue with no impact on safety.',
  2: 'Minor issue, no risk to people or vehicles.',
  3: 'Noticeable problem that affects comfort for passers-by.',
  4: 'Could damage vehicles or trip pedestrians.',
  5: 'Immediate danger to people or vehicles.',
};

export async function analyzeMock(bytes: Uint8Array, note?: string): Promise<StageResult<Analysis>> {
  await sleep(jitter(config.pipeline.mockLatencyMs * 0.6));
  const text = note ?? '';
  const h = createHash('sha256').update(bytes).digest();
  const base = { model: 'mock', costUsd: 0 };

  const reject = REJECTS.find(([re]) => re.test(text));
  if (reject || bytes.byteLength < 1024) {
    const [, reason, description] = reject ?? [null, 'blurry' as const, 'The image is too small to analyse.'];
    return {
      ...base,
      note: `rejected: ${reason}`,
      value: {
        isValid: false,
        rejectReason: reason,
        imageQuality: reason === 'blurry' ? 0.2 : 0.85,
        category: 'other',
        categoryConfidence: 0.15,
        severity: 1,
        severityRationale: '',
        description,
      },
    };
  }

  const keyword = KEYWORDS.find(([re]) => re.test(text))?.[1];
  const category = keyword ?? KEYWORDS[h[0]! % KEYWORDS.length]![1];
  const severity = (2 + (h[1]! % 4)) as Severity; // 2..5
  const unsure = /unsure|emin değil/i.test(text);
  const confidence = unsure ? 0.3 : 0.8 + (h[2]! % 18) / 100;

  const value: Analysis = {
    isValid: !unsure,
    ...(unsure ? { rejectReason: 'low_confidence' as const } : {}),
    imageQuality: 0.7 + (h[3]! % 28) / 100,
    category,
    categoryConfidence: Math.round(confidence * 100) / 100,
    severity,
    severityRationale: RATIONALES[severity],
    description: DESCRIPTIONS[category] ?? CATEGORY_LABELS[category],
  };
  return { ...base, value, note: unsure ? 'rejected: low_confidence' : `${category}, severity ${severity}` };
}

/** Mock dedupe: the nearest same-category open issue within the radius is "the same problem". */
export async function dedupeMock(candidates: Candidate[]): Promise<StageResult<DedupeDecision>> {
  if (candidates.length === 0) return { value: { match: null, candidates }, note: 'no issues nearby' };
  await sleep(jitter(config.pipeline.mockLatencyMs * 0.3));
  const match = candidates[0]!;
  return {
    value: { match, candidates },
    model: 'mock',
    costUsd: 0,
    note: `matched ${match.issue.id} (${Math.round(match.distanceM)} m)`,
  };
}
