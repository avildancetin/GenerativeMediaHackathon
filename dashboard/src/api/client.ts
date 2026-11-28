import type { AuthResponse, Health, Issue, IssueDetail, IssueStatus, Severity, Stats, User } from '../types/contract';
import type { Audience, DepartmentAction, DepartmentId, DismissReason, IssueEvent, Notification, ProposedIssueFields } from '../types/proposed';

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

  /** Department assignment (contract "Routing"). */
  supportsAssignment: boolean;
  /** Assign to a department (an open issue moves to in_progress); null unassigns. */
  assignIssue(id: string, department: DepartmentId | null): Promise<Issue>;

  /** Department workflow and notifications (contract "Routing"). */
  supportsDepartments: boolean;
  /** Department user: resolve, or send back ("başka birimin alanı" / "onarılamadı"). */
  departmentAction(id: string, action: DepartmentAction, note?: string): Promise<Issue>;
  /** The caller's notifications. The real backend takes the audience from the auth token. */
  listNotifications(audience: Audience): Promise<Notification[]>;
  markNotificationsRead(audience: Audience, ids?: string[]): Promise<void>;
  /** Staff and department actions on one issue, oldest first. */
  getIssueHistory(id: string): Promise<IssueEvent[]>;
}

const notInContract = () => Promise.reject(new Error('This action is not in the API contract yet'));

// ---------------------------------------------------------------- auth (contract "Accounts")
// The bearer token from POST /api/auth/login lives in localStorage ("Beni hatırla": survives closing
// the browser) or sessionStorage (this tab only). Everything a staff member changes needs it.

const TOKEN_KEY = 'civiclens.staffToken';

function tokenStores(): Storage[] {
  const list: Storage[] = [];
  try {
    list.push(window.localStorage);
  } catch {
    /* blocked */
  }
  try {
    list.push(window.sessionStorage);
  } catch {
    /* blocked */
  }
  return list;
}

export const session = {
  get token(): string | null {
    for (const s of tokenStores()) {
      try {
        const t = s.getItem(TOKEN_KEY);
        if (t) return t;
      } catch {
        /* blocked */
      }
    }
    return null;
  },
  /** `remember` = keep after the browser closes (localStorage); otherwise this tab only. */
  set(token: string | null, remember = true) {
    for (const s of tokenStores()) {
      try {
        s.removeItem(TOKEN_KEY);
      } catch {
        /* blocked */
      }
    }
    if (!token) return;
    try {
      (remember ? window.localStorage : window.sessionStorage).setItem(TOKEN_KEY, token);
    } catch {
      /* storage blocked: the login lasts until reload */
    }
  },
  /** Set by the app: called when the backend answers 401 (expired or revoked token). */
  onUnauthorized: null as null | (() => void),
};

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? 8000);
  const token = session.token;
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && token && !path.startsWith('/api/auth/login')) session.onUnauthorized?.();
      throw new ApiError((body as { error?: string }).error || `HTTP ${res.status} on ${path}`, res.status);
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Logs a dashboard account in. Citizens are refused here: the panel is for municipality staff. */
export async function login(email: string, password: string, remember = true): Promise<User> {
  const res = await request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  if (res.user.role === 'citizen') {
    // Do not keep a citizen session around in the staff panel.
    session.set(res.token);
    await logout();
    throw new ApiError('Bu panel yalnızca belediye personeli içindir.', 403);
  }
  session.set(res.token, remember);
  return res.user;
}

export async function logout(): Promise<void> {
  try {
    if (session.token) await request('/api/auth/logout', { method: 'POST' });
  } finally {
    session.set(null);
  }
}

/** The logged-in dashboard account, or null when there is no valid session. */
export async function currentUser(): Promise<User | null> {
  if (!session.token) return null;
  try {
    const { user } = await request<{ user: User }>('/api/auth/me');
    return user.role === 'citizen' ? null : user;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      session.set(null);
      return null;
    }
    throw e;
  }
}

// ---------------------------------------------------------------- issues

/**
 * The backend keeps routing as `directorate` + `assignmentHistory` (contract "Routing"); the
 * console works with assignedTo / assignedAt / returned (types/proposed.ts). Same facts, mapped here.
 */
function withRouting(issue: Issue): Issue {
  const history = issue.assignmentHistory ?? [];
  const assignedTo = issue.directorate ?? undefined;
  const lastAssign = [...history].reverse().find((h) => h.kind === 'assigned' && h.to === assignedTo);
  const lastReturn = [...history].reverse().find((h) => h.kind === 'returned');
  const proposed: ProposedIssueFields = {
    ...(assignedTo ? { assignedTo, ...(lastAssign ? { assignedAt: lastAssign.at } : {}) } : {}),
    ...(lastReturn?.from
      ? { returned: { department: lastReturn.from, reason: lastReturn.reason ?? 'other_department', ...(lastReturn.note ? { note: lastReturn.note } : {}), at: lastReturn.at } }
      : {}),
  };
  return { ...issue, ...proposed } as Issue;
}

const issuePath = (id: string) => `/api/issues/${encodeURIComponent(id)}`;

const httpApi: Api = {
  listIssues: () => request<{ issues: Issue[] }>('/api/issues?limit=500').then((r) => r.issues.map(withRouting)),
  getIssue: (id) => request<IssueDetail>(issuePath(id)).then((d) => ({ ...d, issue: withRouting(d.issue) })),
  patchIssue: (id, status) => request<Issue>(issuePath(id), { method: 'PATCH', body: JSON.stringify({ status }) }).then(withRouting),
  getStats: () => request<Stats>('/api/stats'),
  // The backend keeps the AI's severity and stores no dismiss reason (team decision).
  supportsStaffOverrides: false,
  setSeverity: notInContract,
  dismissIssue: (id) => httpApi.patchIssue(id, 'dismissed'),
  supportsAssignment: true,
  assignIssue: (id, department) =>
    request<Issue>(`${issuePath(id)}/assign`, { method: 'POST', body: JSON.stringify({ directorate: department }) }).then(withRouting),
  supportsDepartments: true,
  departmentAction: (id, action, note) =>
    action === 'resolve'
      ? httpApi.patchIssue(id, 'resolved')
      : request<Issue>(`${issuePath(id)}/return`, { method: 'POST', body: JSON.stringify({ reason: action, ...(note ? { note } : {}) }) }).then(withRouting),
  // The audience comes from the token on the backend.
  listNotifications: () => request<{ notifications: Notification[] }>('/api/notifications').then((r) => r.notifications),
  markNotificationsRead: async (_audience, ids) => {
    await request('/api/notifications/read', { method: 'POST', body: JSON.stringify(ids ? { ids } : {}) });
  },
  getIssueHistory: (id) => request<{ events: IssueEvent[] }>(`${issuePath(id)}/history`).then((r) => r.events),
};

/**
 * Whether the real backend answers (same rule as connect()): decides between a real login and the
 * fixture-mode demo login. VITE_DATA_SOURCE=api makes an unreachable backend an error.
 */
export async function backendAvailable(): Promise<boolean> {
  if (SOURCE === 'fixtures') return false;
  try {
    await request<Health>('/api/health', { timeoutMs: 1500 });
    return true;
  } catch (err) {
    if (SOURCE === 'api') throw new Error('Sunucuya ulaşılamıyor. Bağlantınızı kontrol edip tekrar deneyin.');
    void err;
    return false;
  }
}

/** Live event payloads carry the backend issue shape; the console needs the mapped one. */
export const mapIssue = withRouting;

export async function connect(): Promise<{ api: Api; connection: Connection }> {
  if (SOURCE !== 'fixtures') {
    try {
      const health = await request<Health>('/api/health', { timeoutMs: 1500 });
      return { api: httpApi, connection: { mode: 'api', health } };
    } catch (err) {
      if (SOURCE === 'api') throw err;
    }
  }
  // Loaded lazily so fixture code never ships in an API-only build path.
  const { fixtureApi, startFixtureSimulation } = await import('../fixtures/store');
  if (import.meta.env.VITE_FIXTURE_SIMULATION !== 'false') startFixtureSimulation();
  return { api: fixtureApi, connection: { mode: 'fixtures' } };
}
