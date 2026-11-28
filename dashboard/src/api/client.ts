import type { AuthResponse, Health, Issue, IssueDetail, IssueStatus, Severity, Stats } from '../types/contract';
import type { Audience, DepartmentAction, DepartmentId, DismissReason, IssueEvent, Notification } from '../types/proposed';

// Data source selection (env vars, see .env.example):
//   VITE_DATA_SOURCE = auto (default) | api | fixtures
//   VITE_API_URL     = backend base URL (default http://localhost:8787)
// "auto" uses the backend when GET /api/health answers, otherwise falls back to fixtures.

export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:8787';
const SOURCE = (import.meta.env.VITE_DATA_SOURCE || 'auto') as 'auto' | 'api' | 'fixtures';

export type DataMode = 'api' | 'fixtures';
export interface Connection {
  mode: DataMode;
  health?: Health;
}

export interface Api {
  listIssues(): Promise<Issue[]>;
  getIssue(id: string): Promise<IssueDetail>;
  patchIssue(id: string, status: IssueStatus): Promise<Issue>;
  getStats(): Promise<Stats>;

  /** Proposed staff overrides (see types/proposed.ts). */
  supportsStaffOverrides: boolean;
  /** Staff severity override; null reverts to the AI's value. */
  setSeverity(id: string, severity: Severity | null): Promise<Issue>;
  /** Dismiss with a reason. Without contract support only the status change is sent. */
  dismissIssue(id: string, reason: DismissReason): Promise<Issue>;

  /** Proposed department assignment (see types/proposed.ts). */
  supportsAssignment: boolean;
  /** Assign to a department (an open issue moves to in_progress); null unassigns. */
  assignIssue(id: string, department: DepartmentId | null): Promise<Issue>;

  /** Proposed department workflow and notifications (see types/proposed.ts). */
  supportsDepartments: boolean;
  /** Department user: resolve, or send back ("başka birimin alanı" / "onarılamadı"). */
  departmentAction(id: string, action: DepartmentAction, note?: string): Promise<Issue>;
  /** The caller's notifications. The real backend would take the audience from the auth token. */
  listNotifications(audience: Audience): Promise<Notification[]>;
  markNotificationsRead(audience: Audience, ids?: string[]): Promise<void>;
  /** Staff and department actions on one issue, oldest first (empty until the backend has it). */
  getIssueHistory(id: string): Promise<IssueEvent[]>;
}

// Bearer token from POST /api/auth/login (set by auth/session.ts). Sent on every request.
let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;
export function setAuthToken(token: string | null) {
  authToken = token;
}
/** Called when the backend rejects our token (expired, revoked, password reset). */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

const notInContract = () => Promise.reject(new Error('This action is not in the API contract yet'));

async function request<T>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? 8000);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && authToken) onUnauthorized?.();
    if (!res.ok) throw new Error((body as { error?: string }).error || `HTTP ${res.status} on ${path}`);
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

const httpApi: Api = {
  listIssues: () => request<{ issues: Issue[] }>('/api/issues?limit=500').then((r) => r.issues),
  getIssue: (id) => request<IssueDetail>(`/api/issues/${encodeURIComponent(id)}`),
  patchIssue: (id, status) =>
    request<Issue>(`/api/issues/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  getStats: () => request<Stats>('/api/stats'),
  // Switch on (and call the endpoints in types/proposed.ts) once the contract PR lands.
  supportsStaffOverrides: false,
  setSeverity: notInContract,
  // Contract only accepts { status } today, so the reason is not sent (see types/proposed.ts).
  dismissIssue: (id) => httpApi.patchIssue(id, 'dismissed'),
  supportsAssignment: false,
  assignIssue: notInContract,
  supportsDepartments: false,
  departmentAction: notInContract,
  listNotifications: async () => [],
  markNotificationsRead: async () => {},
  getIssueHistory: async () => [],
};

/** Which data source the panel will use: the backend if it answers, else fixtures (see SOURCE). */
export async function detectDataMode(): Promise<{ mode: DataMode; health?: Health }> {
  if (SOURCE !== 'fixtures') {
    try {
      return { mode: 'api', health: await request<Health>('/api/health', { timeoutMs: 1500 }) };
    } catch (err) {
      if (SOURCE === 'api') throw err;
    }
  }
  return { mode: 'fixtures' };
}

/** POST /api/auth/login (staff, coordinators, admin). Errors carry the backend's Turkish message. */
export function apiLogin(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
}

/** POST /api/auth/logout: revokes the current token. */
export function apiLogout(): Promise<unknown> {
  return request('/api/auth/logout', { method: 'POST', body: '{}' });
}

export async function connect(): Promise<{ api: Api; connection: Connection }> {
  const detected = await detectDataMode();
  if (detected.mode === 'api') return { api: httpApi, connection: { mode: 'api', health: detected.health } };
  // Loaded lazily so fixture code never ships in an API-only build path.
  const { fixtureApi, startFixtureSimulation } = await import('../fixtures/store');
  if (import.meta.env.VITE_FIXTURE_SIMULATION !== 'false') startFixtureSimulation();
  return { api: fixtureApi, connection: { mode: 'fixtures' } };
}
