import type { CategoryId, IssueStatus, PriorityBreakdown, RejectReason, ReportVerdict, Severity } from '../types/contract';

// All user-facing strings are Turkish. Contract ids stay English.

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  pothole: 'Çukur',
  sidewalk: 'Bozuk kaldırım',
  drainage: 'Drenaj / su birikintisi',
  streetlight: 'Arızalı sokak lambası',
  road_sign: 'Hasarlı trafik levhası',
  fallen_tree: 'Devrilmiş ağaç',
  garbage: 'Kaçak döküm / çöp',
  graffiti: 'Grafiti',
  other: 'Diğer',
};

export const CATEGORY_CODES: Record<CategoryId, string> = {
  pothole: 'ÇK',
  sidewalk: 'KL',
  drainage: 'DR',
  streetlight: 'AY',
  road_sign: 'LV',
  fallen_tree: 'AĞ',
  garbage: 'ÇP',
  graffiti: 'GR',
  other: 'DĞ',
};

export const STATUS_LABELS: Record<IssueStatus, string> = {
  open: 'Açık',
  in_progress: 'Çalışılıyor',
  resolved: 'Çözüldü',
  dismissed: 'Geçersiz',
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  1: 'Kozmetik',
  2: 'Düşük',
  3: 'Orta',
  4: 'Yüksek',
  5: 'Tehlikeli',
};

export const REJECT_REASON_LABELS: Record<RejectReason, string> = {
  not_infrastructure: 'Altyapı sorunu değil',
  blurry: 'Bulanık',
  unsafe_content: 'Uygunsuz içerik',
  not_a_real_photo: 'Gerçek fotoğraf değil',
  low_confidence: 'Düşük güven',
};

export const VERDICT_LABELS: Record<ReportVerdict, string> = {
  accepted: 'Kabul edildi',
  merged: 'Birleştirildi',
  rejected: 'Reddedildi',
};

export const STAGE_LABELS: Record<string, string> = {
  upload: 'Yükleme',
  analyze: 'Analiz',
  dedupe: 'Kopya kontrolü',
  priority: 'Önceliklendirme',
  fix_preview: 'Onarım önizlemesi',
};

export const PRIORITY_PART_LABELS: Record<keyof PriorityBreakdown, string> = {
  severity: 'Önem',
  reports: 'İhbar sayısı',
  category: 'Kategori',
  age: 'Bekleme',
};

/** Severity colours. Always shown together with the number, never colour only. */
export const SEVERITY_COLORS: Record<Severity, string> = {
  1: '#575752',
  2: '#575752',
  3: '#ca8a04',
  4: '#e85d04',
  5: '#d00000',
};

/** Colour for a 0–100 priority score badge. */
export function priorityColor(score: number): { bg: string; fg: string; border: string } {
  if (score >= 75) return { bg: '#d00000', fg: '#ffffff', border: '#d00000' };
  if (score >= 55) return { bg: '#e85d04', fg: '#ffffff', border: '#e85d04' };
  if (score >= 35) return { bg: '#f7f7f4', fg: '#8a5d00', border: '#ca8a04' };
  return { bg: '#f7f7f4', fg: '#575752', border: '#d4d4ce' };
}
