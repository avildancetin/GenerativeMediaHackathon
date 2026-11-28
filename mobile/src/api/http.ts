/**
 * Real backend client. Endpoints and shapes: docs/API_CONTRACT.md.
 */
import { Platform } from 'react-native';

import { config } from '@/lib/config';

import type { Api, IssueQuery, NewReport, Report } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${config.apiUrl}${path}`, init);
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
  return (await res.json()) as T;
}

function issueQueryString(q: IssueQuery = {}): string {
  const params = new URLSearchParams();
  if (q.status) params.set('status', q.status);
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
      // React Native's FormData accepts a { uri, name, type } file descriptor (iOS + Android).
      form.append('photo', { uri: input.photoUri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
    }
    form.append('lat', String(input.location.lat));
    form.append('lng', String(input.location.lng));
    form.append('reporterId', input.reporterId);
    if (input.note) form.append('note', input.note);
    return request('/api/reports', { method: 'POST', body: form });
  },

  getReport: (id) => request(`/api/reports/${encodeURIComponent(id)}`),

  listReports: async (reporterId) =>
    (await request<{ reports: Report[] }>(`/api/reports?reporterId=${encodeURIComponent(reporterId)}&limit=100`)).reports,

  getIssues: async (query) => (await request<{ issues: Awaited<ReturnType<Api['getIssues']>> }>(`/api/issues${issueQueryString(query)}`)).issues,

  getIssue: (id) => request(`/api/issues/${encodeURIComponent(id)}`),

  getReporter: (reporterId) => request(`/api/reporters/${encodeURIComponent(reporterId)}`),

  // Proposed endpoint, see Api.confirmIssue.
  confirmIssue: (issueId, reporterId) =>
    request(`/api/issues/${encodeURIComponent(issueId)}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reporterId }),
    }),
};
