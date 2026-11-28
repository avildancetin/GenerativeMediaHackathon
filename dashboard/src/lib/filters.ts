import { CATEGORY_IDS, type CategoryId, type Issue, type IssueStatus, type Severity } from '../types/contract';
import { CATEGORY_LABELS } from './labels';
import { DEPARTMENT_IDS, DEPARTMENT_LABELS } from './departments';
import type { DepartmentId, ProposedIssueFields } from '../types/proposed';

export type DepartmentFilter = DepartmentId | 'unassigned';
export const DEPARTMENT_FILTERS: DepartmentFilter[] = ['unassigned', ...DEPARTMENT_IDS];

export interface FilterState {
  query: string;
  statuses: Set<IssueStatus>;
  categories: Set<CategoryId>;
  minSeverity: Severity;
  departments: Set<DepartmentFilter>;
}

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  statuses: new Set<IssueStatus>(['open', 'in_progress']),
  categories: new Set(CATEGORY_IDS),
  minSeverity: 1,
  departments: new Set(DEPARTMENT_FILTERS),
};

export function applyFilters(issues: Issue[], f: FilterState): Issue[] {
  const q = f.query.trim().toLowerCase();
  return issues.filter(
    (i) =>
      f.statuses.has(i.status) &&
      f.departments.has((i as Issue & ProposedIssueFields).assignedTo ?? 'unassigned') &&
      f.categories.has(i.category) &&
      i.severity >= f.minSeverity &&
      (!q || `${i.id} ${i.title} ${i.description} ${CATEGORY_LABELS[i.category]} ${assignedLabel(i)}`.toLowerCase().includes(q)),
  );
}

export type SortKey = 'priority' | 'severity' | 'reports' | 'age';
export interface Sort {
  key: SortKey;
  dir: 1 | -1;
}

export function sortIssues(list: Issue[], sort: Sort): Issue[] {
  const value: Record<SortKey, (i: Issue) => number> = {
    priority: (i) => i.priorityScore,
    severity: (i) => i.severity * 1000 + i.priorityScore,
    reports: (i) => i.reportCount,
    age: (i) => -Date.parse(i.createdAt),
  };
  return [...list].sort((a, b) => (value[sort.key](a) - value[sort.key](b)) * sort.dir);
}

function assignedLabel(i: Issue): string {
  const d = (i as Issue & ProposedIssueFields).assignedTo;
  return d ? DEPARTMENT_LABELS[d] : '';
}
