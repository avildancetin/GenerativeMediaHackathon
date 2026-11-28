import type { Health, Issue, IssueDetail, IssueStatus, Severity, Stats } from '../types/contract';
import type { DismissReason, ResolutionNotice } from '../types/proposed';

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

  /** Proposed resolution notice (see types/proposed.ts). False until the backend implements it. */
  supportsResolutionNotice: boolean;
  getResolutionNotice(id: string): Promise<ResolutionNotice | null>;
  sendResolutionNotice(id: string, photo: File, message: string): Promise<ResolutionNotice>;

  /** Proposed staff overrides (see types/proposed.ts). */
  supportsStaffOverrides: boolean;
  /** Staff severity override; null reverts to the AI's value. */
  setSeverity(id: string, severity: Severity | null): Promise<Issue>;
  /** Dismiss with a reason. Without contract support only the status change is sent. */
  dismissIssue(id: string, reason: DismissReason): Promise<Issue>;
}

const notInContract = () => Promise.reject(new Error('This action is not in the API contract yet'));

async function request<T>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? 8000);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) },
    });
    const body = await res.json().catch(() => ({}));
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
  supportsResolutionNotice: false,
  getResolutionNotice: async () => null,
  sendResolutionNotice: notInContract,
  supportsStaffOverrides: false,
  setSeverity: notInContract,
  // Contract only accepts { status } today, so the reason is not sent (see types/proposed.ts).
  dismissIssue: (id) => httpApi.patchIssue(id, 'dismissed'),
};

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
