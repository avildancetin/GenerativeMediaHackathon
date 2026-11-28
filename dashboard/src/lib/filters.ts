import { CATEGORY_IDS, type CategoryId, type Issue, type IssueStatus, type Severity } from '../types/contract';
import { CATEGORY_LABELS } from './labels';

export interface FilterState {
  query: string;
  statuses: Set<IssueStatus>;
  categories: Set<CategoryId>;
  minSeverity: Severity;
}

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  statuses: new Set<IssueStatus>(['open', 'in_progress']),
  categories: new Set(CATEGORY_IDS),
  minSeverity: 1,
};

export function applyFilters(issues: Issue[], f: FilterState): Issue[] {
  const q = f.query.trim().toLowerCase();
  return issues.filter(
    (i) =>
      f.statuses.has(i.status) &&
      f.categories.has(i.category) &&
      i.severity >= f.minSeverity &&
      (!q || `${i.id} ${i.title} ${i.description} ${CATEGORY_LABELS[i.category]}`.toLowerCase().includes(q)),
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
