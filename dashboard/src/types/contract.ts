import type { DepartmentId, ReturnReason } from './proposed';

// Mirror of docs/API_CONTRACT.md (v0).
// Temporary copy: shared/ is still empty. Once shared/src/index.ts exists, delete this file and
// import from '@shared' instead (see shared/AGENTS.md). Do not add fields here that are not in the contract.

export const CATEGORY_IDS = [
  'pothole',
  'sidewalk',
  'drainage',
  'streetlight',
  'road_sign',
  'fallen_tree',
  'garbage',
  'other',
  // Added later; new categories always go at the end.
  'public_property',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export type Severity = 1 | 2 | 3 | 4 | 5;

export const ISSUE_STATUSES = ['open', 'in_progress', 'resolved', 'dismissed'] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export type ReportVerdict = 'accepted' | 'merged' | 'rejected';
export type RejectReason =
  | 'not_infrastructure'
  | 'blurry'
  | 'unsafe_content'
  | 'not_a_real_photo'
  | 'low_confidence';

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
  pipeline: {
    mode: 'fal' | 'mock';
    totalMs: number;
    totalCostUsd: number;
    stages: PipelineStage[];
  };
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
  reportCount: number; // photo reports + "Ben de gördüm" confirmations
  confirmCount?: number; // of which confirmations (0 when absent)
  priorityScore: number;
  priorityBreakdown: PriorityBreakdown;
  title: string;
  description: string;
  coverPhotoUrl: string;
  fixPreviewUrl?: string;
  /** Oldest first: the AI pipeline opened it (by: null), then every staff status change. */
  statusHistory: StatusChange[];
  // Routing (contract "Routing"). The backend always sends these; fixtures use the proposed
  // assignedTo / returned fields instead (types/proposed.ts), so they are optional here.
  suggestedDirectorate?: DepartmentId | null;
  directorate?: DepartmentId | null;
  assignmentHistory?: AssignmentChange[];
  reportIds: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export interface StatusChange {
  from: IssueStatus | null; // null for the creation entry
  to: IssueStatus;
  at: string;
  by: { id: string; displayName: string; directorate?: DepartmentId } | null; // null = system (AI pipeline)
}

// ---- Accounts (staff login). Contract: "Accounts".

export interface AssignmentChange {
  kind: 'assigned' | 'unassigned' | 'returned';
  from: DepartmentId | null;
  to: DepartmentId | null;
  at: string;
  by: { id: string; displayName: string };
  reason?: ReturnReason;
  note?: string;
}

export type UserRole = 'citizen' | 'staff' | 'coordinator' | 'admin';

/** Turkish role labels (contract ROLE_TR). One admin (the software owner) > coordinators > staff. */
export const ROLE_TR: Record<UserRole, string> = { citizen: 'Vatandaş', staff: 'Personel', coordinator: 'Koordinatör', admin: 'Yönetici' };

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  /** Staff only: their unit (contract "Routing"). */
  directorate?: DepartmentId;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: User;
}

// ---- Realtime (GET /api/events, Server-Sent Events). Contract: "Realtime events".

export type IssueChange = 'created' | 'merged' | 'confirmed' | 'status' | 'fix_preview' | 'assigned';

export type ServerEvent =
  | { type: 'hello'; pipelineMode: 'fal' | 'mock'; serverTime: string }
  | { type: 'report.created'; report: Report; issue: Issue | null }
  | { type: 'issue.updated'; change: IssueChange; issue: Issue }
  | { type: 'stats.updated'; stats: Stats };

export interface Stats {
  issues: Record<IssueStatus, number>;
  reports: { total: number; accepted: number; merged: number; rejected: number };
  byCategory: Partial<Record<CategoryId, number>>;
  pipeline: { avgMs: number; p95Ms: number; totalCostUsd: number; avgCostUsd: number };
}

export interface Health {
  ok: true;
  pipelineMode: 'fal' | 'mock';
  models: Record<string, string>;
}

export interface IssueDetail {
  issue: Issue;
  reports: Report[];
}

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

/** Priority score (0–100) exactly as defined in the contract. The backend is the authority;
 *  the dashboard only uses this for fixtures and to explain the stored breakdown. */
export function computePriority(
  severity: Severity,
  reportCount: number,
  category: CategoryId,
  createdAt: string,
  now = Date.now(),
): { priorityScore: number; priorityBreakdown: PriorityBreakdown } {
  const daysOpen = Math.max(0, (now - Date.parse(createdAt)) / 86_400_000);
  const priorityBreakdown: PriorityBreakdown = {
    severity: round1(((severity - 1) / 4) * 50),
    reports: round1(Math.min(25, Math.log10(Math.max(1, reportCount)) * 25)),
    category: round1(CATEGORY_WEIGHTS[category] * 15),
    age: round1(Math.min(10, daysOpen)),
  };
  const priorityScore = Math.round(
    priorityBreakdown.severity + priorityBreakdown.reports + priorityBreakdown.category + priorityBreakdown.age,
  );
  return { priorityScore, priorityBreakdown };
}

/** Maximum points per part, for drawing the breakdown bars. */
export const PRIORITY_MAX: PriorityBreakdown = { severity: 50, reports: 25, category: 15, age: 10 };

function round1(n: number) {
  return Math.round(n * 10) / 10;
}
