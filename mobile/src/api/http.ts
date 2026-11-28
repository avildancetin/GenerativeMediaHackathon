/**
 * Real backend client. Endpoints and shapes: docs/API_CONTRACT.md.
 */
import { Platform } from 'react-native';

import { authStore } from '@/lib/auth';
import { config } from '@/lib/config';

import type { Api, AuthResponse, IssueQuery, NewReport, PhoneStartResponse, Report, TranscribeResponse, User } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const LOCAL_ORIGIN = /http:\/\/(?:localhost|127\.0\.0\.1):\d+/g;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // Signed in: every request carries the bearer token (reports are then credited to the account).
  const token = authStore.token();
  const headers = new Headers(init?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(`${config.apiUrl}${path}`, { ...init, headers });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message, res.status);
  }
  // The backend builds photo URLs from its PUBLIC_URL, which defaults to localhost: on a phone that is
  // the phone itself. Point such URLs at the address the app actually reaches the backend on.
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text.replace(LOCAL_ORIGIN, config.apiUrl)) as T;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

function issueQueryString(q: IssueQuery = {}): string {
  const params = new URLSearchParams();
  if (q.status) params.set('status', typeof q.status === 'string' ? q.status : q.status.join(','));
  if (q.category) params.set('category', q.category);
  if (q.limit) params.set('limit', String(q.limit));
  if (q.near) params.set('near', `${q.near.lat},${q.near.lng}`);
  if (q.radius) params.set('radius', String(q.radius));
  const s = params.toString();
  return s ? `?${s}` : '';
}

export const httpApi: Api = {
  mode: 'http',

  health: () => request('/api/health'),

  async submitReport(input: NewReport) {
    const form = new FormData();
    if (Platform.OS === 'web') {
      // Browser preview: FormData needs a real Blob.
      form.append('photo', await (await fetch(input.photoUri)).blob(), 'photo.jpg');
    } else {
      // Expo's fetch (the global fetch since SDK 52) does not take React Native's { uri, name, type }
      // descriptor ("Unsupported FormDataPart implementation"): it needs a Blob-like with bytes().
      // expo-file-system's File is one, read straight from the local photo.
      const { File } = require('expo-file-system') as typeof import('expo-file-system');
      form.append('photo', new File(input.photoUri) as unknown as Blob, 'photo.jpg');
    }
    form.append('lat', String(input.location.lat));
    form.append('lng', String(input.location.lng));
    form.append('reporterId', input.reporterId);
    if (input.note) form.append('note', input.note);
    // The pipeline is synchronous (the backend may wait up to ~45 s for the model): allow 90 s.
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 90_000);
    try {
      return await request('/api/reports', { method: 'POST', body: form, signal: abort.signal });
    } finally {
      clearTimeout(timer);
    }
  },

  getReport: (id) => request(`/api/reports/${encodeURIComponent(id)}`),

  listReports: async (reporterId) =>
    (await request<{ reports: Report[] }>(`/api/reports?reporterId=${encodeURIComponent(reporterId)}&limit=100`)).reports,

  getIssues: async (query) => (await request<{ issues: Awaited<ReturnType<Api['getIssues']>> }>(`/api/issues${issueQueryString(query)}`)).issues,

  getIssue: (id) => request(`/api/issues/${encodeURIComponent(id)}`),

  getReporter: (reporterId) => request(`/api/reporters/${encodeURIComponent(reporterId)}`),

  startPhoneLogin: (phone) => post<PhoneStartResponse>('/api/auth/phone/start', { phone }),

  verifyPhoneLogin: (input) => post<AuthResponse>('/api/auth/phone/verify', input),

  me: () => request<{ user: User }>('/api/auth/me'),

  updateName: (displayName) =>
    request<{ user: User }>('/api/auth/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName }) }),

  logout: async () => {
    await post('/api/auth/logout', {});
  },

  registerPush: async (expoPushToken) => {
    await post('/api/push/register', { expoPushToken });
  },

  unregisterPush: async (expoPushToken) => {
    await post('/api/push/unregister', { expoPushToken });
  },

  confirmIssue: (issueId) => request(`/api/issues/${encodeURIComponent(issueId)}/confirm`, { method: 'POST' }),

  async transcribe(audioUri) {
    const form = new FormData();
    if (Platform.OS === 'web') {
      form.append('audio', await (await fetch(audioUri)).blob(), 'note.webm');
    } else {
      // Same Blob-like File as the photo upload (see submitReport); the recorder writes .m4a.
      const { File } = require('expo-file-system') as typeof import('expo-file-system');
      form.append('audio', new File(audioUri) as unknown as Blob, 'note.m4a');
    }
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 45_000);
    try {
      return await request<TranscribeResponse>('/api/transcribe', { method: 'POST', body: form, signal: abort.signal });
    } finally {
      clearTimeout(timer);
    }
  },
};
