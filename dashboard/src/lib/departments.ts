import type { CategoryId, Issue } from '../types/contract';
import { DEPARTMENT_IDS, type DepartmentId, type ProposedIssueFields, type ReturnReason } from '../types/proposed';

export { DEPARTMENT_IDS };

export const DEPARTMENT_LABELS: Record<DepartmentId, string> = {
  fen_isleri: 'Fen İşleri Müdürlüğü',
  iski: 'İSKİ',
  destek_hizmetleri: 'Destek Hizmetleri Müdürlüğü',
  trafik: 'Trafik Müdürlüğü',
  park_bahce: 'Park ve Bahçeler Müdürlüğü',
  temizlik: 'Temizlik İşleri Müdürlüğü',
};

/** For the narrow table column. */
export const DEPARTMENT_SHORT: Record<DepartmentId, string> = {
  fen_isleri: 'Fen İşleri',
  iski: 'İSKİ',
  destek_hizmetleri: 'Destek Hiz.',
  trafik: 'Trafik',
  park_bahce: 'Park Bahçe',
  temizlik: 'Temizlik',
};

/** Which department usually handles each AI category. null: no suggestion, staff decide. */
const CATEGORY_DEPARTMENT: Record<CategoryId, DepartmentId | null> = {
  pothole: 'fen_isleri',
  sidewalk: 'fen_isleri',
  drainage: 'iski',
  streetlight: 'destek_hizmetleri',
  road_sign: 'trafik',
  fallen_tree: 'park_bahce',
  garbage: 'temizlik',
  public_property: 'fen_isleri',
  other: null,
};

export function suggestDepartment(category: CategoryId): DepartmentId | null {
  return CATEGORY_DEPARTMENT[category];
}

/** Suggestion for a specific issue: none if the suggested department already sent it back as not theirs. */
export function suggestFor(issue: Issue & ProposedIssueFields): DepartmentId | null {
  const rule = suggestDepartment(issue.category);
  const r = issue.returned;
  return r && !issue.assignedTo && r.reason === 'other_department' && r.department === rule ? null : rule;
}

export const RETURN_REASON_LABELS: Record<ReturnReason, string> = {
  other_department: 'Başka bir birimin sorumluluk alanı',
  cannot_repair: 'Onarılamadı',
};
