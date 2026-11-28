import type { CategoryId, IssueStatus, PriorityBreakdown, RejectReason, ReportVerdict, Severity } from '../types/contract';
import type { DismissReason } from '../types/proposed';

// All user-facing strings are Turkish. Contract ids stay English.

// Same wording as the backend (backend/src/tr.ts, shared CATEGORIES[].tr): issue titles, CSV export
// and push notifications use these exact names, so the panel must too.
export const CATEGORY_LABELS: Record<CategoryId, string> = {
  pothole: 'Çukur',
  sidewalk: 'Bozuk kaldırım',
  drainage: 'Tıkalı rögar / su birikintisi',
  streetlight: 'Arızalı sokak lambası',
  road_sign: 'Hasarlı trafik levhası',
  fallen_tree: 'Devrilmiş ağaç',
  garbage: 'Çöp ve kaçak döküm',
  graffiti: 'Grafiti',
  other: 'Diğer sorun',
  public_property: 'Hasarlı kent mobilyası',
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
  public_property: 'KM',
};

export const STATUS_LABELS: Record<IssueStatus, string> = {
  open: 'Açık',
  in_progress: 'İşlemde',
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
  1: '#b4bac3',
  2: '#8c939e',
  3: '#e9a426',
  4: '#f08a24',
  5: '#e5484d',
};

/** Dot colour per issue status (status pills, legend). */
export const STATUS_COLORS: Record<IssueStatus, string> = {
  open: '#8c939e',
  in_progress: '#2f5bd3',
  resolved: '#3e8e5e',
  dismissed: '#c3c8cf',
};

/** Tinted background + text colour for a 0–100 priority score badge. */
export function priorityTone(score: number): { bg: string; fg: string } {
  if (score >= 75) return { bg: '#fdeced', fg: '#c4343a' };
  if (score >= 55) return { bg: '#fef0e2', fg: '#b8590b' };
  if (score >= 35) return { bg: '#fdf5df', fg: '#94680a' };
  return { bg: '#f1f2f4', fg: '#5b616b' };
}

export const DISMISS_REASON_LABELS: Record<DismissReason, string> = {
  private_property: 'Özel mülk',
  already_fixed: 'Zaten onarılmış',
  not_municipal: 'Belediye sorumluluğunda değil',
  invalid_report: 'Geçersiz ihbar',
};
