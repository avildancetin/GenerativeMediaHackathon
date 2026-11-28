// Department workflow types. These used to be dashboard-only proposals; they are now part of the
// contract (docs/API_CONTRACT.md "Departments", shared/), so this file only re-exports them under
// the names the dashboard uses, plus the dashboard's own role model.

import type { DepartmentId, Issue } from '@shared';

export {
  DEPARTMENT_IDS,
  DISMISS_REASONS,
  type DepartmentAction,
  type DepartmentId,
  type DismissReason,
  type IssueActivity,
  type IssueActivityKind,
  type IssueReturn,
  type Notification,
  type NotificationKind,
  type ReturnReason,
} from '@shared';

/** The department fields on Issue (all optional in the contract). */
export type ProposedIssueFields = Pick<Issue, 'aiSeverity' | 'dismissReason' | 'assignedTo' | 'assignedAt' | 'returned' | 'activity'>;

/** What the signed-in person sees: the coordinator console, or one department's worklist. */
export type Role = { kind: 'admin' } | { kind: 'department'; department: DepartmentId };
/** Whose notifications: coordinators ("admin") or one department. */
export type Audience = 'admin' | DepartmentId;
