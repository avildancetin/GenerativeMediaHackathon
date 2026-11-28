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
  stage: 'upload' | 'analyze' | 'dedupe' | 'priority' | 'privacy' | 'fix_preview' | (string & {});
  ms: number;
  model?: string;
  costUsd?: number;
  note?: string;
}

export type PipelineMode = 'fal' | 'mock';

/** processing: privacy checks running · public: blurred photo at photoUrl · withheld: kept private. */
export type PhotoStatus = 'processing' | 'public' | 'withheld';

export interface TranscribeResponse {
  /** Turkish transcript, trimmed; "" when nothing was said. */
  text: string;
  durationSec?: number;
}

export interface Report {
  id: string;
  createdAt: string;
  reporterId: string;
  /** The PUBLIC photo (faces and plates blurred); "" until photoStatus is "public". */
  photoUrl: string;
  /** Absent on older data = "public". See contract "Privacy: photos on the public map". */
  photoStatus?: PhotoStatus;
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
  /** "" until the first report's photo is public (see photo_ready). */
  coverPhotoUrl: string;
  fixPreviewUrl?: string;
  /** Oldest first. First entry: the AI pipeline opened it (by: null). Then staff status changes. */
  statusHistory: StatusChange[];
  reportIds: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export interface StatusChange {
  from: IssueStatus | null; // null for the creation entry
  to: IssueStatus;
  at: string;
  by: { id: string; displayName: string } | null; // null = system (AI pipeline)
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

export type IssueChange = 'created' | 'merged' | 'confirmed' | 'status' | 'fix_preview' | 'photo_ready';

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
