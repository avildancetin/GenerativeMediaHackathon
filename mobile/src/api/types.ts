/**
 * Mirror of docs/API_CONTRACT.md. Do not add fields here that are not in the contract.
 * When Vildan fills `shared/`, replace this file with a re-export from `@shared`.
 */

export const CATEGORY_IDS = [
  'pothole',
  'sidewalk',
  'drainage',
  'streetlight',
  'road_sign',
  'fallen_tree',
  'garbage',
  'other',
  // Added in the contract later; new categories go at the end.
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

export interface PipelineTrace {
  mode: 'fal' | 'mock';
  totalMs: number;
  totalCostUsd: number;
  stages: PipelineStage[];
}

export interface Report {
  id: string;
  createdAt: string;
  reporterId: string;
  /** The public photo (faces and plates blurred); "" until photoStatus is "public". */
  photoUrl: string;
  /** Absent on older data = "public". */
  photoStatus?: PhotoStatus;
  location: GeoPoint;
  note?: string;
  verdict: ReportVerdict;
  analysis: Analysis;
  issueId: string | null;
  pipeline: PipelineTrace;
}

/** processing: privacy checks running · public: blurred photo at photoUrl · withheld: never published. */
export type PhotoStatus = 'processing' | 'public' | 'withheld';

/** POST /api/transcribe */
export interface TranscribeResponse {
  text: string;
  durationSec?: number;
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
  /** Of which confirmations (absent = 0). */
  confirmCount?: number;
  priorityScore: number;
  priorityBreakdown: PriorityBreakdown;
  title: string;
  description: string;
  /** "" until the first report's photo has passed the privacy checks. */
  coverPhotoUrl: string;
  fixPreviewUrl?: string;
  /** Oldest first. Optional here so older payloads (mock, cached) still type-check. */
  statusHistory?: StatusChange[];
  reportIds: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export interface StatusChange {
  from: IssueStatus | null;
  to: IssueStatus;
  at: string;
  /** null = system (the AI pipeline opened it) */
  by: { id: string; displayName: string } | null;
}

export interface SubmitReportResponse {
  verdict: ReportVerdict;
  report: Report;
  issue: Issue | null;
  message: string;
  pointsEarned: number;
}

export interface IssueDetailResponse {
  issue: Issue;
  reports: Report[];
}

export interface Badge {
  id: string;
  label: string;
  emoji: string;
  description: string;
}

export interface ReporterProfile {
  reporterId: string;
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
  pipelineMode: 'fal' | 'mock';
  models: Record<string, string>;
}

export type UserRole = 'citizen' | 'staff' | 'admin';

export interface User {
  id: string;
  /** Staff/admin login; "" for citizens (they log in by phone). */
  email: string;
  /** Citizens: E.164, e.g. "+905321234567". */
  phone?: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: User;
  /** New citizen: ask for the name next, then PATCH /api/auth/me. */
  needsName?: true;
}

/** Answer of POST /api/auth/phone/start. */
export interface PhoneStartResponse {
  ok: true;
  /** Seconds until another code may be requested. */
  resendInSec: number;
  /** Only when the backend runs without an SMS provider (demo): the code, so the flow can be shown. */
  devCode?: string;
}

/** Query params of GET /api/issues. */
export interface IssueQuery {
  /** One status or several (sent as a comma list, see the contract). */
  status?: IssueStatus | readonly IssueStatus[];
  category?: CategoryId;
  limit?: number;
  near?: GeoPoint;
  /** meters, used with `near` */
  radius?: number;
}

/** What the report screen hands to the API layer. */
export interface NewReport {
  /** Local file uri from the camera / gallery, already resized (see lib/photo.ts). */
  photoUri: string;
  location: GeoPoint;
  reporterId: string;
  note?: string;
}

/** The one interface both the real backend client and the mock implement. */
export interface Api {
  mode: 'http' | 'mock';
  health(): Promise<Health>;
  submitReport(input: NewReport): Promise<SubmitReportResponse>;
  getReport(id: string): Promise<Report>;
  /** GET /api/reports?reporterId= : this reporter's reports, newest first. */
  listReports(reporterId: string): Promise<Report[]>;
  getIssues(query?: IssueQuery): Promise<Issue[]>;
  getIssue(id: string): Promise<IssueDetailResponse>;
  getReporter(reporterId: string): Promise<ReporterProfile>;
  /** "Ben de gördüm": POST /api/issues/:id/confirm (citizen login, empty body) -> current Issue. */
  confirmIssue(issueId: string): Promise<Issue>;
  /** Voice note → Turkish text: POST /api/transcribe (citizen login, multipart `audio`). */
  transcribe(audioUri: string): Promise<TranscribeResponse>;

  /**
   * Citizens log in by phone: POST /api/auth/phone/start { phone } -> PhoneStartResponse, then
   * POST /api/auth/phone/verify { phone, code } -> AuthResponse (`needsName` for a new citizen).
   */
  startPhoneLogin(phone: string): Promise<PhoneStartResponse>;
  verifyPhoneLogin(input: { phone: string; code: string }): Promise<AuthResponse>;
  /** GET /api/auth/me */
  me(): Promise<{ user: User }>;
  /** PATCH /api/auth/me { displayName } (≥ 2 characters) */
  updateName(displayName: string): Promise<{ user: User }>;
  /** POST /api/auth/logout */
  logout(): Promise<void>;
  /** POST /api/push/register (citizen login), POST /api/push/unregister */
  registerPush(expoPushToken: string): Promise<void>;
  unregisterPush(expoPushToken: string): Promise<void>;
}
