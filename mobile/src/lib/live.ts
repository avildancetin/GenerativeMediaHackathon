/**
 * Live updates from the backend (GET /api/events, Server-Sent Events, see docs/API_CONTRACT.md
 * "Realtime events"). One connection for the whole app; screens subscribe and refresh themselves
 * when an issue changes or one of my reports finishes the pipeline. Mock mode has no server, so the
 * mock API emits the same events locally.
 */
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import EventSource from 'react-native-sse';

import type { Issue, Report } from '@/api/types';

import { authStore, getActiveReporterId } from './auth';
import { config } from './config';

export type LiveEvent =
  | { type: 'issue.updated'; change: 'created' | 'merged' | 'status' | 'fix_preview' | 'confirmed' | (string & {}); issue: Issue }
  | { type: 'report.created'; report: Report; issue: Issue | null }
  /**
   * Local only: events may have been missed (the app was in the background, the connection dropped,
   * or a push notification arrived), so every screen reloads. Passes every `useLiveRefresh` filter.
   */
  | { type: 'resync' };

type Listener = (e: LiveEvent) => void;
const listeners = new Set<Listener>();

export function emitLive(e: LiveEvent) {
  listeners.forEach((l) => l(e));
}

let source: EventSource<'issue.updated' | 'report.created'> | null = null;
let currentKey: string | null = null;
/** Whether any connection has opened yet: a later open is a reconnect after a gap. */
let everOpened = false;

async function connect() {
  if (config.useMock) return;
  const reporterId = await getActiveReporterId();
  const token = authStore.token();
  const key = `${reporterId}|${token ?? ''}`;
  if (source && key === currentKey) return;
  disconnect();
  currentKey = key;
  const url = `${config.apiUrl}/api/events?types=issue.updated,report.created&reporterId=${encodeURIComponent(reporterId)}`;
  const es = new EventSource<'issue.updated' | 'report.created'>(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    pollingInterval: 3000, // reconnect delay from the contract
  });
  const forward = (type: LiveEvent['type']) => (ev: { data: string | null }) => {
    if (!ev.data) return;
    try {
      emitLive({ type, ...JSON.parse(ev.data) } as LiveEvent);
    } catch {
      /* malformed event: ignore */
    }
  };
  es.addEventListener('issue.updated', forward('issue.updated'));
  es.addEventListener('report.created', forward('report.created'));
  // The server does not replay what happened while we were away, so a reconnect reloads the screens.
  es.addEventListener('open', () => {
    if (everOpened) emitLive({ type: 'resync' });
    everOpened = true;
  });
  source = es;
}

function disconnect() {
  source?.removeAllEventListeners();
  source?.close();
  source = null;
  currentKey = null;
}

/** Mounted once in the root layout: connects, follows sign-in/out, pauses in the background. */
export function useLiveConnection() {
  useEffect(() => {
    void connect();
    const offAuth = authStore.subscribe(() => void connect());
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void connect();
        // Status changes made while the app was in the background (e.g. from the municipality panel).
        emitLive({ type: 'resync' });
      } else disconnect();
    });
    return () => {
      offAuth();
      sub.remove();
      disconnect();
    };
  }, []);
}

/** Calls `onChange` (debounced) whenever an issue changes or one of my reports is processed. */
export function useLiveRefresh(onChange: () => void, filter?: (e: LiveEvent) => boolean) {
  const latest = useRef({ onChange, filter });
  latest.current = { onChange, filter };
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const listener: Listener = (e) => {
      if (e.type !== 'resync' && latest.current.filter && !latest.current.filter(e)) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => latest.current.onChange(), 400);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (timer) clearTimeout(timer);
    };
  }, []);
}
