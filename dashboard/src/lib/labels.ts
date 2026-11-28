import type { CategoryId, IssueStatus, RejectReason, Severity } from '../types/contract';

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  pothole: 'Pothole',
  sidewalk: 'Broken sidewalk',
  drainage: 'Drainage / flooding',
  streetlight: 'Streetlight out',
  road_sign: 'Damaged road sign',
  fallen_tree: 'Fallen tree',
  garbage: 'Illegal dumping',
  graffiti: 'Graffiti',
  other: 'Other',
};

export const CATEGORY_CODES: Record<CategoryId, string> = {
  pothole: 'PH',
  sidewalk: 'SW',
  drainage: 'DR',
  streetlight: 'SL',
  road_sign: 'RS',
  fallen_tree: 'FT',
  garbage: 'GB',
  graffiti: 'GR',
  other: 'OT',
};

export const STATUS_LABELS: Record<IssueStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  1: 'Cosmetic',
  2: 'Minor',
  3: 'Moderate',
  4: 'High',
  5: 'Dangerous',
};

export const REJECT_REASON_LABELS: Record<RejectReason, string> = {
  not_infrastructure: 'Not infrastructure',
  blurry: 'Too blurry',
  unsafe_content: 'Unsafe content',
  not_a_real_photo: 'Not a real photo',
  low_confidence: 'Low confidence',
};

/** Severity colours. Always shown together with the number, never colour only. */
export const SEVERITY_COLORS: Record<Severity, string> = {
  1: '#4c9a6a',
  2: '#8aa23a',
  3: '#d4a017',
  4: '#dd6a2c',
  5: '#c8323a',
};
