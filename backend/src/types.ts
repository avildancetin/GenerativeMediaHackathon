// Mirrors docs/API_CONTRACT.md (v0). The contract is the source of truth: if this file and the
// contract disagree, fix this file. Once shared/ is filled, these move there.

export const CATEGORY_IDS = [
  'pothole',
  'sidewalk',
  'drainage',
  'streetlight',
  'road_sign',
  'fallen_tree',
  'garbage',
  'other',
  // Added later: new categories go at the end (contract rule), ids never change.
  'public_property',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORY_WEIGHTS: Record<CategoryId, number> = {
  pothole: 1.0,
  drainage: 0.9,
  fallen_tree: 0.9,
  sidewalk: 0.8,
  road_sign: 0.8,
  streetlight: 0.7,
  garbage: 0.5,
  other: 0.4,
  public_property: 0.6,
};

/** Municipal units (müdürlükler) that fix issues. Staff belong to exactly one. */
export const DIRECTORATE_IDS = ['fen_isleri', 'iski', 'destek_hizmetleri', 'trafik', 'park_bahce', 'temizlik'] as const;
export type DirectorateId = (typeof DIRECTORATE_IDS)[number];

/** Which unit the Koordinatör is offered first for each category; null = no suggestion, they pick. */
export const SUGGESTED_DIRECTORATE: Record<CategoryId, DirectorateId | null> = {
  pothole: 'fen_isleri',
  sidewalk: 'fen_isleri',
  drainage: 'iski',
  streetlight: 'destek_hizmetleri',
  road_sign: 'trafik',
  fallen_tree: 'park_bahce',
  garbage: 'temizlik',
  public_property: 'park_bahce',
  other: null,
};

export type Severity = 1 | 2 | 3 | 4 | 5;

export const ISSUE_STATUSES = ['open', 'in_progress', 'resolved', 'dismissed'] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export type ReportVerdict = 'accepted' | 'merged' | 'rejected';

export const REJECT_REASONS = [
  'not_infrastructure',
  'blurry',
  'unsafe_content',
  'not_a_real_photo',
  'low_confidence',
] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Analysis {
  isValid: boolean;
  rejectReason?: RejectReason;
  imageQuality: number;
  category: CategoryId;
  categoryConfidence: number;
  severity: Severity;
  severityRationale: string;
  description: string;
}

export interface PipelineStage {
  stage: 'upload' | 'analyze' | 'dedupe' | 'priority' | 'fix_preview' | (string & {});
  ms: number;
  model?: string;
  costUsd?: number;
  note?: string;
}

export type PipelineMode = 'fal' | 'mock';

export interface Report {
  id: string;
  createdAt: string;
  reporterId: string;
  photoUrl: string;
  location: GeoPoint;
  note?: string;
  verdict: ReportVerdict;
  analysis: Analysis;
  issueId: string | null;
  pipeline: { mode: PipelineMode; totalMs: number; totalCostUsd: number; stages: PipelineStage[] };
}

export interface PriorityBreakdown {
  severity: number;
  reports: number;
  category: number;
  age: number;
}

export interface Issue {
  id: string;
  category: CategoryId;
  status: IssueStatus;
  location: GeoPoint;
  severity: Severity;
  /** Photo reports + "Ben de gördüm" confirmations. */
  reportCount: number;
  /** Of which confirmations without a photo (absent = 0). */
  confirmCount?: number;
  priorityScore: number;
  priorityBreakdown: PriorityBreakdown;
  title: string;
  description: string;
  coverPhotoUrl: string;
  fixPreviewUrl?: string;
  /** Oldest first. First entry: the AI pipeline opened it (by: null). Then staff status changes. */
  statusHistory: StatusChange[];
  /** Unit offered to the Koordinatör for this category (null for "other"). */
  suggestedDirectorate: DirectorateId | null;
  /** Unit the issue is assigned to; null = waiting in the Koordinatör's inbox. */
  directorate: DirectorateId | null;
  /** Oldest first: every assignment by a Koordinatör and every "Birime ait değil" return. */
  assignmentHistory: AssignmentChange[];
  reportIds: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

/** Why a unit sent an issue back to the Koordinatör. */
export const RETURN_REASONS = ['other_department', 'cannot_repair'] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export interface AssignmentChange {
  /**
   * assigned: Koordinatör/admin sent it to a unit (an open issue becomes in_progress).
   * unassigned: Koordinatör/admin took it back to the inbox.
   * returned: the unit's staff sent it back ("Birime ait değil" / "Onarılamadı"); it becomes open.
   */
  kind: 'assigned' | 'unassigned' | 'returned';
  from: DirectorateId | null;
  to: DirectorateId | null;
  at: string;
  by: { id: string; displayName: string };
  /** returned only. */
  reason?: ReturnReason;
  /** Optional note given when returning. */
  note?: string;
}

/** Who a notification is for: the Koordinatör desk (coordinators + admin) or one unit. */
export type NotificationAudience = 'admin' | DirectorateId;
export type NotificationKind =
  | 'assigned' //         to a unit: new work
  | 'unassigned' //       to a unit: taken back or moved elsewhere
  | 'resolved' //         to the Koordinatör: the unit resolved it
  | ReturnReason; //      to the Koordinatör: the unit sent it back

export interface Notification {
  id: string; // "ntf_…"
  createdAt: string;
  audience: NotificationAudience;
  kind: NotificationKind;
  issueId: string;
  issueTitle: string;
  department: DirectorateId;
  note?: string;
  /** Shared by everyone in the audience (one desk, one unit). */
  read: boolean;
}

/** GET /api/issues/:id/history: staff and unit actions, oldest first (derived from the histories). */
export type IssueEventKind = 'assigned' | 'unassigned' | 'started' | 'resolved' | 'reopened' | 'dismissed' | ReturnReason;
export interface IssueEvent {
  id: string;
  issueId: string;
  at: string;
  kind: IssueEventKind;
  /** The Koordinatör desk or the unit that did it. */
  actor: NotificationAudience;
  /** The staff member or coordinator (absent for system changes). */
  by?: { id: string; displayName: string };
  department?: DirectorateId;
  fromDepartment?: DirectorateId;
  note?: string;
}

export interface Directorate {
  id: DirectorateId;
  name: string; // Turkish, e.g. "Fen İşleri Müdürlüğü"
  /** Categories this unit is suggested for. */
  categories: CategoryId[];
}

/** POST /api/issues/assign-suggested */
export interface AssignSuggestedResponse {
  /** How many issues were sent to their suggested unit. */
  assigned: number;
  /** Unassigned open issues left in the inbox because their category has no suggestion. */
  skipped: number;
  issues: Issue[];
}

export interface StatusChange {
  from: IssueStatus | null; // null for the creation entry
  to: IssueStatus;
  at: string;
  /** null = system (AI pipeline). `directorate` is set when a unit's staff member made the change. */
  by: { id: string; displayName: string; directorate?: DirectorateId } | null;
}

export interface SubmitReportResponse {
  verdict: ReportVerdict;
  report: Report;
  issue: Issue | null;
  message: string;
  pointsEarned: number;
}

export interface Stats {
  issues: Record<IssueStatus, number>;
  reports: { total: number; accepted: number; merged: number; rejected: number };
  byCategory: Partial<Record<CategoryId, number>>;
  pipeline: { avgMs: number; p95Ms: number; totalCostUsd: number; avgCostUsd: number };
}

export interface Badge {
  id: string;
  label: string;
  emoji: string;
  description: string;
}

export interface ReporterProfile {
  reporterId: string;
  /** Set when the reporter is a registered user. */
  displayName?: string;
  points: number;
  reportsSubmitted: number;
  reportsAccepted: number;
  reportsMerged: number;
  issuesResolved: number;
  badges: Badge[];
}

export interface Health {
  ok: true;
  pipelineMode: PipelineMode;
  models: Record<string, string>;
}

// ---- Accounts (/api/auth/*, /api/admin/users). Additive, see contract "Accounts".

// 'coordinator' ("Koordinatör") added later: manages staff. Exactly one admin (the software owner).
export const USER_ROLES = ['citizen', 'staff', 'admin', 'coordinator'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface User {
  id: string; // "usr_…"; a citizen's reports use this as reporterId
  /** Staff/admin login; "" for citizens (they log in by phone). */
  email: string;
  /** Citizens: E.164, e.g. "+905321234567". */
  phone?: string;
  displayName: string;
  role: UserRole;
  /** Staff only: the unit they work in. They see and work on the issues assigned to it. */
  directorate?: DirectorateId;
  createdAt: string;
}

export interface PhoneStartResponse {
  ok: true;
  /** Wait this long before asking for another code. */
  resendInSec: number;
  /** Only while the backend has no SMS provider (demo): the code itself. */
  devCode?: string;
}

export interface AuthResponse {
  token: string; // send as `Authorization: Bearer <token>`
  expiresAt: string;
  user: User;
  /** New citizen: ask for the name next and send it with PATCH /api/auth/me { displayName }. */
  needsName?: true;
}

// ---- Push notifications (Expo). Additive, see contract "Push notifications".

export interface PushRegistration {
  expoPushToken: string; // "ExponentPushToken[…]"
  reporterId: string; // user id when logged in, otherwise the device reporterId
}

// ---- Analytics (GET /api/analytics, staff only)

export interface Analytics {
  range: { from: string; to: string };
  timeline: {
    date: string; // YYYY-MM-DD (UTC)
    reports: number;
    accepted: number;
    merged: number;
    rejected: number;
    issuesOpened: number;
    issuesResolved: number;
  }[];
  categories: {
    category: CategoryId;
    issues: number;
    open: number;
    inProgress: number;
    resolved: number;
    dismissed: number;
    avgSeverity: number;
    avgResolveHours: number | null;
  }[];
  resolution: { resolvedCount: number; avgHours: number | null; medianHours: number | null; p90Hours: number | null };
  rejectReasons: Partial<Record<RejectReason, number>>;
  /** Open + in-progress issues bucketed on a ~cellM grid, for a heatmap. */
  hotspots: { center: GeoPoint; openIssues: number; avgPriority: number; topCategory: CategoryId }[];
  cellM: number;
}

// ---- Realtime (GET /api/events, Server-Sent Events). Additive, see contract "Realtime events".

export type IssueChange = 'created' | 'merged' | 'confirmed' | 'status' | 'fix_preview' | 'assigned';

export type ServerEvent =
  /** First event on every connection. */
  | { type: 'hello'; pipelineMode: PipelineMode; serverTime: string }
  /** A report finished the pipeline (any verdict). Carries the full fal analysis + stage timings. */
  | { type: 'report.created'; report: Report; issue: Issue | null }
  /** An issue was created or changed. `issue` is the full, current object. */
  | { type: 'issue.updated'; change: IssueChange; issue: Issue }
  /** Fresh totals after every report or status change. */
  | { type: 'stats.updated'; stats: Stats };

export type ServerEventType = ServerEvent['type'];
