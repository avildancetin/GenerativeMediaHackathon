// The API contract in code. Mirrors docs/API_CONTRACT.md exactly; when they disagree, fix this file.
// Zero dependencies, no enums (works with the backend's tsx, Vite and Metro). Import as `@shared`.

// ---------------------------------------------------------------- enumerations

export const CATEGORIES = [
  { id: 'pothole', en: 'Pothole', tr: 'Çukur', emoji: '🕳️', weight: 1.0 },
  { id: 'sidewalk', en: 'Broken sidewalk', tr: 'Bozuk kaldırım', emoji: '🧱', weight: 0.8 },
  { id: 'drainage', en: 'Blocked drain', tr: 'Drenaj / su birikintisi', emoji: '💧', weight: 0.9 },
  { id: 'streetlight', en: 'Broken streetlight', tr: 'Arızalı sokak lambası', emoji: '💡', weight: 0.7 },
  { id: 'road_sign', en: 'Damaged road sign', tr: 'Hasarlı trafik levhası', emoji: '🪧', weight: 0.8 },
  { id: 'fallen_tree', en: 'Fallen tree', tr: 'Devrilmiş ağaç', emoji: '🌳', weight: 0.9 },
  { id: 'garbage', en: 'Illegal dumping', tr: 'Çöp ve kaçak döküm', emoji: '🗑️', weight: 0.5 },
  { id: 'other', en: 'Other problem', tr: 'Diğer sorun', emoji: '❓', weight: 0.4 },
  // Added later; new categories always go at the end.
  { id: 'public_property', en: 'Damaged street furniture', tr: 'Hasarlı kent mobilyası', emoji: '🪑', weight: 0.6 },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as readonly CategoryId[];
export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!;

export type Severity = 1 | 2 | 3 | 4 | 5; // 1 cosmetic … 5 dangerous to people/vehicles

/** Municipal units (müdürlükler). Staff work in exactly one. */
export const DIRECTORATES = [
  { id: 'fen_isleri', tr: 'Fen İşleri Müdürlüğü' },
  { id: 'iski', tr: 'İSKİ' },
  { id: 'destek_hizmetleri', tr: 'Destek Hizmetleri Müdürlüğü' },
  { id: 'trafik', tr: 'Trafik Müdürlüğü' },
  { id: 'park_bahce', tr: 'Park ve Bahçeler Müdürlüğü' },
  { id: 'temizlik', tr: 'Temizlik İşleri Müdürlüğü' },
] as const;
export type DirectorateId = (typeof DIRECTORATES)[number]['id'];
export const DIRECTORATE_IDS = DIRECTORATES.map((d) => d.id) as readonly DirectorateId[];
export const directorateLabelTr = (id: DirectorateId) => DIRECTORATES.find((d) => d.id === id)!.tr;

export const RETURN_REASONS = ['other_department', 'cannot_repair'] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];
export const RETURN_REASON_TR: Record<ReturnReason, string> = {
  other_department: 'Başka bir birimin sorumluluk alanı',
  cannot_repair: 'Onarılamadı',
};

/** Unit the Koordinatör is offered for each category; null = no suggestion. */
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

export const ISSUE_STATUSES = ['open', 'in_progress', 'resolved', 'dismissed'] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const REPORT_VERDICTS = ['accepted', 'merged', 'rejected'] as const;
export type ReportVerdict = (typeof REPORT_VERDICTS)[number];

export const REJECT_REASONS = [
  'not_infrastructure',
  'blurry',
  'unsafe_content',
  'not_a_real_photo',
  'low_confidence',
] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

export type PipelineMode = 'fal' | 'mock';

// ---------------------------------------------------------------- Turkish display labels
// The API sends enum ids in English; show these to users. Same text the backend uses.

export const STATUS_TR: Record<IssueStatus, string> = {
  open: 'Açık',
  in_progress: 'İşlemde',
  resolved: 'Çözüldü',
  dismissed: 'Geçersiz',
};

export const SEVERITY_TR: Record<Severity, string> = {
  1: 'Kozmetik',
  2: 'Küçük',
  3: 'Orta',
  4: 'Ciddi',
  5: 'Acil tehlike',
};

export const VERDICT_TR: Record<ReportVerdict, string> = {
  accepted: 'Kabul edildi',
  merged: 'Birleştirildi',
  rejected: 'Reddedildi',
};

export const REJECT_REASON_TR: Record<RejectReason, string> = {
  not_infrastructure: 'Altyapı sorunu değil',
  blurry: 'Bulanık veya karanlık',
  unsafe_content: 'Uygunsuz içerik',
  not_a_real_photo: 'Gerçek fotoğraf değil',
  low_confidence: 'Emin olunamadı',
};

export const ROLE_TR = { citizen: 'Vatandaş', staff: 'Personel', coordinator: 'Koordinatör', admin: 'Yönetici' } as const;

export const categoryLabelTr = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!.tr;

// ---------------------------------------------------------------- objects

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Analysis {
  isValid: boolean;
  rejectReason?: RejectReason;
  imageQuality: number; // 0..1
  category: CategoryId;
  categoryConfidence: number; // 0..1
  severity: Severity;
  severityRationale: string; // one sentence, shown to staff
  description: string; // one line, shown to everyone
}

export interface PipelineStage {
  stage: 'upload' | 'analyze' | 'dedupe' | 'priority' | 'fix_preview' | (string & {});
  ms: number;
  model?: string; // fal endpoint / model id used
  costUsd?: number;
  note?: string; // e.g. "pothole, severity 4" / "matched iss_ab12"
}

export interface Report {
  id: string; // "rep_…"
  createdAt: string;
  reporterId: string;
  photoUrl: string;
  location: GeoPoint;
  note?: string;
  verdict: ReportVerdict;
  analysis: Analysis;
  issueId: string | null; // null when rejected
  pipeline: { mode: PipelineMode; totalMs: number; totalCostUsd: number; stages: PipelineStage[] };
}

export interface PriorityBreakdown {
  severity: number;
  reports: number;
  category: number;
  age: number;
}

export interface Issue {
  id: string; // "iss_…"
  category: CategoryId;
  status: IssueStatus;
  location: GeoPoint; // mean of merged reports
  severity: Severity; // max over merged reports
  reportCount: number; // photo reports + "Ben de gördüm" confirmations
  confirmCount?: number; // of which confirmations (0 when absent)
  priorityScore: number; // 0..100
  priorityBreakdown: PriorityBreakdown;
  title: string;
  description: string;
  coverPhotoUrl: string;
  fixPreviewUrl?: string; // optional generated "after repair" image
  statusHistory: StatusChange[]; // oldest first
  /** Unit suggested for the category (null for "other"). */
  suggestedDirectorate: DirectorateId | null;
  /** Assigned unit; null = waiting in the Koordinatör's inbox. */
  directorate: DirectorateId | null;
  assignmentHistory: AssignmentChange[]; // oldest first
  reportIds: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

/** One routing step: assigned by a Koordinatör/admin, or returned by the unit's staff. */
export interface AssignmentChange {
  kind: 'assigned' | 'unassigned' | 'returned';
  from: DirectorateId | null;
  to: DirectorateId | null; // null when unassigned or returned to the inbox
  at: string;
  by: { id: string; displayName: string };
  reason?: ReturnReason; // returned only
  note?: string;
}

/** 'admin' = the Koordinatör desk (coordinators + admin). */
export type NotificationAudience = 'admin' | DirectorateId;
export interface Notification {
  id: string;
  createdAt: string;
  audience: NotificationAudience;
  kind: 'assigned' | 'unassigned' | 'resolved' | ReturnReason;
  issueId: string;
  issueTitle: string;
  department: DirectorateId;
  note?: string;
  read: boolean;
}

/** GET /api/issues/:id/history */
export interface IssueEvent {
  id: string;
  issueId: string;
  at: string;
  kind: 'assigned' | 'unassigned' | 'started' | 'resolved' | 'reopened' | 'dismissed' | ReturnReason;
  actor: NotificationAudience;
  by?: { id: string; displayName: string };
  department?: DirectorateId;
  fromDepartment?: DirectorateId;
  note?: string;
}

/** GET /api/directorates */
export interface Directorate {
  id: DirectorateId;
  name: string;
  categories: CategoryId[];
}

/** POST /api/issues/:id/assign (null = back to the inbox; an open issue becomes in_progress). */
export interface AssignRequest {
  directorate: DirectorateId | null;
}
/** POST /api/issues/:id/return */
export interface ReturnRequest {
  reason?: ReturnReason; // default other_department
  note?: string;
}
/** POST /api/issues/assign-suggested ("Tümünü önerilene gönder") */
export interface AssignSuggestedResponse {
  assigned: number;
  skipped: number; // left in the inbox: no suggestion
  issues: Issue[];
}

export interface StatusChange {
  from: IssueStatus | null; // null for the creation entry
  to: IssueStatus;
  at: string;
  /** null = system (AI pipeline); directorate = a unit's staff member made the change. */
  by: { id: string; displayName: string; directorate?: DirectorateId } | null;
}

export interface SubmitReportResponse {
  verdict: ReportVerdict;
  report: Report;
  issue: Issue | null;
  message: string; // friendly sentence for the citizen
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
  displayName?: string; // set when the reporter is a registered user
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

// ---------------------------------------------------------------- accounts

export const USER_ROLES = ['citizen', 'staff', 'admin', 'coordinator'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface User {
  id: string; // "usr_…"; a logged-in citizen's reports use this as reporterId
  email: string; // staff/admin login; "" for citizens (they log in by phone)
  phone?: string; // citizens: E.164, e.g. "+905321234567"
  displayName: string;
  role: UserRole;
  /** Staff only: the unit they work in. */
  directorate?: DirectorateId;
  createdAt: string;
}

/** Send `token` as `Authorization: Bearer <token>`. */
export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: User;
  /** New citizen: ask for the name next and send it with PATCH /api/auth/me { displayName }. */
  needsName?: true;
}

/** POST /api/auth/phone/start (citizens). */
export interface PhoneStartRequest {
  phone: string; // E.164; "0532…" is also accepted
}
export interface PhoneStartResponse {
  ok: true;
  resendInSec: number; // wait this long before asking for another code
  devCode?: string; // only while the backend has no SMS provider (demo)
}
/** POST /api/auth/phone/verify (citizens): first verify creates the account. */
export interface PhoneVerifyRequest {
  phone: string;
  code: string;
}
/** POST /api/auth/login: staff and admins only. */
export interface LoginRequest {
  email: string;
  password: string;
}
export interface UpdateMeRequest {
  displayName?: string;
  currentPassword?: string;
  newPassword?: string;
}
/** POST /api/admin/users (admin only). Never admin or citizen; staff need a directorate. */
export interface CreateUserRequest {
  email: string;
  password: string;
  displayName: string;
  role: 'coordinator' | 'staff';
  directorate?: DirectorateId;
}
/** PATCH /api/admin/users/:id (admin only). */
export interface UpdateUserRequest {
  displayName?: string;
  role?: 'coordinator' | 'staff';
  directorate?: DirectorateId;
}
/** POST /api/admin/users/:id/password (admin only; coordinators and staff). */
export interface ResetPasswordRequest {
  newPassword: string; // ≥ 8 characters
}

// ---------------------------------------------------------------- push notifications (Expo)

export interface PushRegistration {
  expoPushToken: string; // "ExponentPushToken[…]"
  reporterId: string; // user id when logged in, otherwise the device reporterId
}
/** POST /api/push/register (citizen login required; the token is tied to the account). */
export interface PushRegisterRequest {
  expoPushToken: string;
}
/** `data` payload of every status notification. */
export interface IssueStatusPushData {
  type: 'issue.status';
  issueId: string;
  status: IssueStatus;
}

// ---------------------------------------------------------------- analytics (staff)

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
  hotspots: { center: GeoPoint; openIssues: number; avgPriority: number; topCategory: CategoryId }[];
  cellM: number;
}

// ---------------------------------------------------------------- responses

export interface IssuesResponse {
  issues: Issue[];
}
export interface IssueDetailResponse {
  issue: Issue;
  reports: Report[];
}
export interface ReportsResponse {
  reports: Report[];
}
export interface ApiError {
  error: string;
}
export interface MeResponse {
  user: User;
}
export interface UsersResponse {
  users: User[];
}

// ---------------------------------------------------------------- realtime (GET /api/events)

export const SERVER_EVENT_TYPES = ['hello', 'report.created', 'issue.updated', 'stats.updated'] as const;
export type ServerEventType = (typeof SERVER_EVENT_TYPES)[number];

export type IssueChange = 'created' | 'merged' | 'confirmed' | 'status' | 'fix_preview' | 'assigned';

export type ServerEvent =
  | { type: 'hello'; pipelineMode: PipelineMode; serverTime: string }
  | { type: 'report.created'; report: Report; issue: Issue | null }
  | { type: 'issue.updated'; change: IssueChange; issue: Issue }
  | { type: 'stats.updated'; stats: Stats };

/** Parse one SSE message's `data` into a typed event. */
export const parseServerEvent = (data: string): ServerEvent => JSON.parse(data) as ServerEvent;

// ---------------------------------------------------------------- rules

/** Priority score 0–100, as stored by the backend; the dashboard uses it to explain the score. */
export function computePriority(input: {
  severity: Severity;
  reportCount: number;
  category: CategoryId;
  createdAt: string;
  until?: string; // age stops at close time
  now?: Date;
}): { priorityScore: number; priorityBreakdown: PriorityBreakdown } {
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const end = input.until ? new Date(input.until) : (input.now ?? new Date());
  const daysOpen = Math.max(0, (end.getTime() - new Date(input.createdAt).getTime()) / 86_400_000);
  const priorityBreakdown: PriorityBreakdown = {
    severity: round1(((input.severity - 1) / 4) * 50),
    reports: round1(Math.min(25, Math.log10(Math.max(1, input.reportCount)) * 25)),
    category: round1(categoryById(input.category).weight * 15),
    age: round1(Math.min(10, daysOpen)),
  };
  const total = priorityBreakdown.severity + priorityBreakdown.reports + priorityBreakdown.category + priorityBreakdown.age;
  return { priorityScore: Math.round(Math.min(100, total)), priorityBreakdown };
}

export const POINTS = { accepted: 10, merged: 5, rejected: 0, resolvedBonus: 20 } as const;
