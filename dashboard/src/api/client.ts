import type { AuthResponse, CreateUserRequest, Health, Issue, IssueDetail, IssueStatus, Severity, Stats, UpdateUserRequest, User } from '../types/contract';
import type { Audience, DepartmentAction, DepartmentId, DismissReason, Notification } from '../types/proposed';

// Data source selection (env vars, see .env.example):
//   VITE_DATA_SOURCE = api (default) | auto | fixtures
//   VITE_API_URL     = backend base URL (default http://localhost:8787)
// "api": the real backend only; while it is down the console says so and keeps retrying, it never
// shows test data. "fixtures": built-in test data only (offline demo). "auto": backend if
// GET /api/health answers, otherwise fixtures.

export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:8787';
const SOURCE = (import.meta.env.VITE_DATA_SOURCE || 'api') as 'auto' | 'api' | 'fixtures';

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

  // Department workflow (docs/API_CONTRACT.md "Departments"). On by default in fixtures; against
  // the backend only when GET /api/health lists the "departments" feature.
  supportsStaffOverrides: boolean;
  /** Severity override; null reverts to the AI's value. */
  setSeverity(id: string, severity: Severity | null): Promise<Issue>;
  /** Dismiss with a reason. Without backend support only the status change is sent. */
  dismissIssue(id: string, reason: DismissReason): Promise<Issue>;
  supportsAssignment: boolean;
  /** Assign to a department (an open issue moves to in_progress); null unassigns. */
  assignIssue(id: string, department: DepartmentId | null): Promise<Issue>;
  supportsDepartments: boolean;
  /** Department account: resolve, or send back ("başka birimin alanı" / "onarılamadı"). */
  departmentAction(id: string, action: DepartmentAction, note?: string): Promise<Issue>;
  /** The caller's notifications (the backend knows the caller from the token; fixtures need the audience). */
  listNotifications(audience: Audience): Promise<Notification[]>;
  markNotificationsRead(audience: Audience, ids?: string[]): Promise<void>;

  // Account management (/api/admin/users).
  listUsers(): Promise<User[]>;
  createUser(req: CreateUserRequest): Promise<User>;
  updateUser(id: string, req: UpdateUserRequest): Promise<User>;
  resetPassword(id: string, newPassword: string): Promise<void>;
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

const notInContract = () => Promise.reject(new Error('Sunucu bu işlemi henüz desteklemiyor.'));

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
    if (!res.ok) throw new Error((body as { error?: string }).error || `Sunucu hatası (${res.status}).`);
    return body as T;
  } catch (err) {
    // Network failures and timeouts reach the UI, so say them in Turkish.
    if ((err as Error).name === 'AbortError') throw new Error('Sunucu zamanında yanıt vermedi.');
    if (err instanceof TypeError) throw new Error('Sunucuya ulaşılamadı.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

const issuePath = (id: string) => `/api/issues/${encodeURIComponent(id)}`;
const patch = (id: string, body: object) => request<Issue>(issuePath(id), { method: 'PATCH', body: JSON.stringify(body) });

function createHttpApi(health: Health): Api {
  const departments = health.features?.includes('departments') ?? false;
  return {
    listIssues: () => request<{ issues: Issue[] }>('/api/issues?limit=500').then((r) => r.issues),
    getIssue: (id) => request<IssueDetail>(issuePath(id)),
    patchIssue: (id, status) => patch(id, { status }),
    getStats: () => request<Stats>('/api/stats'),
    supportsStaffOverrides: departments,
    setSeverity: (id, severity) => (departments ? patch(id, { severity }) : notInContract()),
    // An older backend only accepts { status }, so the reason is dropped there.
    dismissIssue: (id, dismissReason) => patch(id, departments ? { status: 'dismissed', dismissReason } : { status: 'dismissed' }),
    supportsAssignment: departments,
    assignIssue: (id, assignedTo) => (departments ? patch(id, { assignedTo }) : notInContract()),
    supportsDepartments: departments,
    departmentAction: (id, action, note) =>
      departments
        ? request<Issue>(`${issuePath(id)}/department-action`, { method: 'POST', body: JSON.stringify({ action, ...(note ? { note } : {}) }) })
        : notInContract(),
    listNotifications: async () =>
      departments && authToken ? (await request<{ notifications: Notification[] }>('/api/notifications')).notifications : [],
    markNotificationsRead: async (_audience, ids) => {
      if (departments && authToken) await request('/api/notifications/read', { method: 'POST', body: JSON.stringify(ids ? { ids } : {}) });
    },
    listUsers: () => request<{ users: User[] }>('/api/admin/users').then((r) => r.users),
    createUser: (req) => request<{ user: User }>('/api/admin/users', { method: 'POST', body: JSON.stringify(req) }).then((r) => r.user),
    updateUser: (id, req) =>
      request<{ user: User }>(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(req) }).then((r) => r.user),
    resetPassword: async (id, newPassword) => {
      await request(`/api/admin/users/${encodeURIComponent(id)}/password`, { method: 'POST', body: JSON.stringify({ newPassword }) });
    },
  };
}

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
  if (detected.mode === 'api') return { api: createHttpApi(detected.health!), connection: { mode: 'api', health: detected.health } };
  // Loaded lazily so fixture code never ships in an API-only build path.
  const { fixtureApi, startFixtureSimulation } = await import('../fixtures/store');
  // Invented reports only when asked for (VITE_FIXTURE_SIMULATION=true): by default test data stays put,
  // so nobody mistakes simulated reports for real ones.
  if (import.meta.env.VITE_FIXTURE_SIMULATION === 'true') startFixtureSimulation();
  return { api: fixtureApi, connection: { mode: 'fixtures' } };
}

/**
 * Live updates from GET /api/events (Server-Sent Events). Calls `onChange` for every issue, report
 * or stats event and reports the connection state; EventSource reconnects by itself.
 */
export function subscribeToEvents(onChange: () => void, onState: (live: boolean) => void): () => void {
  const es = new EventSource(`${API_URL}/api/events?types=hello,report.created,issue.updated,stats.updated`);
  es.addEventListener('hello', () => onState(true));
  for (const type of ['report.created', 'issue.updated', 'stats.updated']) es.addEventListener(type, onChange);
  es.onerror = () => onState(false);
  return () => es.close();
}
