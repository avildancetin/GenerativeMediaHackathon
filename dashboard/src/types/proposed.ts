import type { Severity } from './contract';

// Everything in this file is PROPOSED, NOT IN docs/API_CONTRACT.md YET. The fixture backend
// implements all of it; the HTTP client switches each part on with a `supports*` flag once a
// contract PR adds it.

// --- Staff overrides --------------------------------------------------------------------------
//
//   PATCH /api/issues/:id   { "severity": Severity | null }   null = go back to the AI's value;
//                           the backend recomputes priorityScore / priorityBreakdown
//   PATCH /api/issues/:id   { "status": "dismissed", "dismissReason": DismissReason }
//
// Until then the HTTP client only sends `status` (the dismiss reason is dropped) and severity
// editing is disabled.

export const DISMISS_REASONS = ['private_property', 'already_fixed', 'not_municipal', 'invalid_report'] as const;
export type DismissReason = (typeof DISMISS_REASONS)[number];

// --- Departments and assignment ---------------------------------------------------------------
//
//   PATCH /api/issues/:id   { "assignedTo": DepartmentId | null }      admin only; null = unassign
//
// Assigning an "open" issue moves it to "in_progress" and puts it straight on the department's
// worklist (no acceptance step). The suggested department is derived on the client from the AI
// category (lib/departments.ts), so the backend does not store it.
//
//   POST /api/issues/:id/department-action   { "action": DepartmentAction, "note"?: string }
//
// Department users only, on issues assigned to them:
//   resolve           status → resolved, stays assigned
//   other_department  "Başka bir birimin sorumluluk alanı": unassign, status → open, sets `returned`
//   cannot_repair     "Onarılamadı": same as above with that reason, so the admin decides next
// Each action creates a Notification for the admin; assigning creates one for the department.

export const DEPARTMENT_IDS = ['fen_isleri', 'iski', 'destek_hizmetleri', 'trafik', 'park_bahce', 'temizlik'] as const;
export type DepartmentId = (typeof DEPARTMENT_IDS)[number];

export type DepartmentAction = 'resolve' | 'other_department' | 'cannot_repair';
export type ReturnReason = Exclude<DepartmentAction, 'resolve'>;

export interface IssueReturn {
  department: DepartmentId;
  reason: ReturnReason;
  note?: string;
  at: string;
}

export interface ProposedIssueFields {
  /** Set when staff changed the severity: what the AI originally said. */
  aiSeverity?: Severity;
  dismissReason?: DismissReason;
  assignedTo?: DepartmentId;
  assignedAt?: string;
  /** Last time a department sent the issue back. Kept after reassignment so the reason stays visible. */
  returned?: IssueReturn;
}

// --- Users and notifications ------------------------------------------------------------------
//
//   POST /api/auth/login   { email, password } → { token, user: { email, name, role } }
//   GET  /api/notifications                     → { notifications: Notification[] } for the caller
//   POST /api/notifications/read   { ids?: string[] }   omit ids = mark all read
//
// The backend must scope every issue endpoint by role: a department only sees and acts on issues
// assigned to it. The dashboard also filters on the client, but that is not access control.

export type Role = { kind: 'admin' } | { kind: 'department'; department: DepartmentId };
/** Who a notification is for. */
export type Audience = 'admin' | DepartmentId;

export type NotificationKind =
  | 'assigned' //            to a department: new work
  | 'unassigned' //          to a department: admin took it back or moved it elsewhere
  | 'resolved' //            to admin: department marked it resolved
  | 'other_department' //    to admin: department says it belongs to another department
  | 'cannot_repair'; //      to admin: department could not repair it

export interface Notification {
  id: string;
  createdAt: string;
  audience: Audience;
  kind: NotificationKind;
  issueId: string;
  issueTitle: string;
  department: DepartmentId;
  note?: string;
  read: boolean;
}

// --- Issue history ----------------------------------------------------------------------------
//
//   GET /api/issues/:id/history   → { events: IssueEvent[] }   oldest first
//
// Staff and department actions only. Report arrivals come from the reports already returned by
// GET /api/issues/:id, so the timeline merges both.

export type IssueEventKind =
  | 'assigned' //          department set; fromDepartment when moved from another one
  | 'unassigned'
  | 'started' //           status → in_progress without an assignment
  | 'resolved'
  | 'reopened'
  | 'dismissed' //         dismissReason
  | 'severity_changed' //  severityFrom → severityTo
  | 'other_department' //  sent back by a department, with note
  | 'cannot_repair'; //    sent back by a department, with note

export interface IssueEvent {
  id: string;
  issueId: string;
  at: string;
  kind: IssueEventKind;
  /** Who did it: the coordinator or a department. */
  actor: Audience;
  department?: DepartmentId;
  fromDepartment?: DepartmentId;
  note?: string;
  dismissReason?: DismissReason;
  severityFrom?: Severity;
  severityTo?: Severity;
}
