// No-key mode: same shapes, no fal calls, zero cost. Deterministic so frontends can rely on it.
//
// Steering the mock from the app (put a keyword in the `note` field):
//   category: "pothole"/"çukur", "sidewalk"/"kaldırım", "drain"/"flood"/"rögar", "light"/"lamba",
//             "sign"/"tabela", "tree"/"ağaç", "garbage"/"çöp", "bench"/"bank"/"park"/"grafiti"
//   reject:   "selfie" → not_infrastructure, "blurry" → blurry, "screenshot" → not_a_real_photo,
//             "nsfw" → unsafe_content, "unsure" → low_confidence
// Without a keyword the category and severity are derived from a hash of the photo bytes.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.ts';
import { type Analysis, type CategoryId, type RejectReason, type Severity } from '../types.ts';
import type { AnalyzeOutput, StageResult } from './analyze.ts';
import { decideMatch, type Candidate } from './dedupe.ts';
import { CATEGORY_TR, NOTE_TR } from '../tr.ts';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = (base: number) => Math.round(base * (0.7 + Math.random() * 0.6));

/** Served at /uploads: only published (privacy-checked) photos and seed placeholders. */
export const UPLOADS_DIR = path.join(config.dataDir, 'uploads');
/** Never served: the unchecked originals in mock mode. */
export const PRIVATE_DIR = path.join(config.dataDir, 'private');

/** Mock-mode "upload" of the unchecked original: a local file nobody can fetch. */
export async function savePrivateLocal(bytes: Uint8Array, ext: string, id: string): Promise<string> {
  fs.mkdirSync(PRIVATE_DIR, { recursive: true });
  const file = path.join(PRIVATE_DIR, `${id}.${ext}`);
  fs.writeFileSync(file, bytes);
  await sleep(jitter(config.pipeline.mockLatencyMs * 0.15));
  return `file://${file}`;
}

/** Mock-mode publish of a checked photo. */
export async function uploadLocal(bytes: Uint8Array, ext: string, id: string): Promise<string> {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const file = `${id}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, file), bytes);
  return `${config.publicUrl}/uploads/${file}`;
}

const KEYWORDS: [RegExp, CategoryId][] = [
  [/pothole|çukur|cukur|asphalt|asfalt/i, 'pothole'],
  [/sidewalk|pavement|kaldırım|kaldirim|parke/i, 'sidewalk'],
  [/drain|flood|water|rögar|rogar|su baskın|su baskin|logar/i, 'drainage'],
  [/light|lamp|lamba|aydınlatma/i, 'streetlight'],
  [/sign|tabela|levha|işaret/i, 'road_sign'],
  [/tree|branch|ağaç|agac|dal\b/i, 'fallen_tree'],
  [/garbage|trash|rubbish|dump|çöp|cop\b/i, 'garbage'],
  [/bench|\bbank\b|playground|\bpark(ta|ı|ın|taki)?\b|oyun park|salıncak|kaydırak|durağ|durak\b|shelter|çeşme|kent mobilya|graffiti|grafiti|vandal/i, 'public_property'],
];

const REJECTS: [RegExp, RejectReason, string][] = [
  [/selfie/i, 'not_infrastructure', 'Bir kişinin özçekimi; görünür bir sokak sorunu yok.'],
  [/blurry|bulanık|bulanik/i, 'blurry', 'Ayrıntıların seçilemediği bulanık bir fotoğraf.'],
  [/screenshot|ekran görüntüsü/i, 'not_a_real_photo', 'Bir telefon ekranının ekran görüntüsü.'],
  [/nsfw/i, 'unsafe_content', 'Herkese açık haritaya uygun olmayan içerik.'],
];

const DESCRIPTIONS: Record<CategoryId, string> = {
  pothole: 'Cadde şeridinde asfaltta açılmış çukur.',
  sidewalk: 'Kaldırımda kırık ve yerinden oynamış parke taşları.',
  drainage: 'Çevresinde su birikmiş tıkalı yağmur suyu ızgarası.',
  streetlight: 'Arızalı ya da yanmayan sokak lambası.',
  road_sign: 'Kısmen eğilmiş, okunması zor hasarlı trafik levhası.',
  fallen_tree: 'Kaldırımın üzerine devrilmiş büyük ağaç dalı.',
  garbage: 'Çöp konteynerlerinin yanına bırakılmış ev atığı yığını.',
  other: 'İncelenmesi gereken bir kamusal alan sorunu.',
  public_property: 'Parkta oturma tahtaları kırılmış bir bank.',
};

const RATIONALES: Record<Severity, string> = {
  1: 'Güvenliğe etkisi olmayan kozmetik bir sorun.',
  2: 'Küçük bir sorun; insanlar ve araçlar için risk yok.',
  3: 'Gelip geçenlerin konforunu etkileyen belirgin bir sorun.',
  4: 'Araçlara zarar verebilir ya da yayaları düşürebilir.',
  5: 'İnsanlar ve araçlar için acil tehlike.',
};

/**
 * Mock of the single analyze call. Duplicate check: the nearest same-category open issue within the
 * radius is "the same problem" (a different-category neighbour is never merged, as in fal mode).
 */
export async function analyzeMock(bytes: Uint8Array, note: string | undefined, candidates: Candidate[]): Promise<StageResult<AnalyzeOutput>> {
  const res = await analyzeMockOnly(bytes, note);
  const a = res.value;
  if (!a.isValid) return { ...res, value: { analysis: a, dedupe: { match: null, candidates, note: '' } } };
  const same = candidates.findIndex((c) => c.issue.category === a.category);
  const dedupe = decideMatch(candidates, a.category, same === -1 ? null : same + 2, same === -1 ? 0.9 : 1);
  return { ...res, value: { analysis: a, dedupe }, note: `${res.note}; ${dedupe.note}` };
}

async function analyzeMockOnly(bytes: Uint8Array, note?: string): Promise<StageResult<Analysis>> {
  await sleep(jitter(config.pipeline.mockLatencyMs * 0.6));
  const text = note ?? '';
  const h = createHash('sha256').update(bytes).digest();
  const base = { model: 'mock', costUsd: 0 };

  const reject = REJECTS.find(([re]) => re.test(text));
  if (reject || bytes.byteLength < 1024) {
    const [, reason, description] = reject ?? [null, 'blurry' as const, 'Görüntü analiz için çok küçük.'];
    return {
      ...base,
      note: NOTE_TR.rejected(reason),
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
    description: DESCRIPTIONS[category] ?? CATEGORY_TR[category],
  };
  return { ...base, value, note: unsure ? NOTE_TR.rejected('low_confidence') : NOTE_TR.analyzed(category, severity) };
}
