import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { API_URL, connect, mapIssue, type Api, type Connection } from '../api/client';
import type { Issue, IssueDetail, IssueStatus, ServerEvent, Severity, Stats } from '../types/contract';
import type { Audience, DepartmentAction, DepartmentId, DismissReason, IssueEvent, Notification, ProposedIssueFields } from '../types/proposed';

const POLL_MS = Number(import.meta.env.VITE_POLL_MS) || 4000;
const FRESH_MS = 6000;
/** Safety-net poll while the live event stream is connected. */
const LIVE_POLL_MS = 30_000;

/**
 * Connects once, then polls issues, stats and notifications so reports from the phone appear
 * without a reload. `audience` is the signed-in admin or department; a department only gets the
 * issues assigned to it (the backend must enforce the same, this is only the view).
 */
export function useDashboard(audience: Audience) {
  const [client, setClient] = useState<{ api: Api; connection: Connection } | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const known = useRef<Map<string, number> | null>(null); // id -> reportCount

  useEffect(() => {
    connect().then(setClient).catch((e: Error) => setError(`Cannot reach backend: ${e.message}`));
  }, []);

  const refresh = useCallback(async () => {
    if (!client) return;
    try {
      const [list, s, notes] = await Promise.all([client.api.listIssues(), client.api.getStats(), client.api.listNotifications(audience)]);
      // Highlight issues that are new or received a new report since the previous poll.
      if (known.current) {
        const changed = list.filter((i) => (known.current!.get(i.id) ?? 0) < i.reportCount).map((i) => i.id);
        if (changed.length) {
          setFreshIds((prev) => new Set([...prev, ...changed]));
          setTimeout(() => setFreshIds((prev) => {
            const next = new Set(prev);
            changed.forEach((id) => next.delete(id));
            return next;
          }), FRESH_MS);
        }
      }
      known.current = new Map(list.map((i) => [i.id, i.reportCount]));
      setIssues(list);
      setStats(s);
      setNotifications(notes);
      setLastUpdated(Date.now());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [client, audience]);

  // Live: with the real backend, changes arrive over Server-Sent Events (GET /api/events), so
  // polling is only a slow safety net. Fixtures (or a dropped stream) keep the fast POLL_MS.
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!client) return;
    refresh();
    const t = setInterval(refresh, live ? LIVE_POLL_MS : POLL_MS);
    return () => clearInterval(t);
  }, [client, refresh, live]);

  useEffect(() => {
    if (client?.connection.mode !== 'api' || typeof EventSource === 'undefined') return;
    const es = new EventSource(`${API_URL}/api/events?types=hello,issue.updated,stats.updated`);
    const markFresh = (id: string) => {
      setFreshIds((prev) => new Set([...prev, id]));
      setTimeout(() => setFreshIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      }), FRESH_MS);
    };
    // Routing and status changes also create notifications: fetch them (coalesced) after an event.
    let notesTimer: ReturnType<typeof setTimeout> | null = null;
    const refreshNotes = () => {
      if (notesTimer) return;
      notesTimer = setTimeout(() => {
        notesTimer = null;
        client.api.listNotifications(audience).then(setNotifications).catch(() => undefined);
      }, 300);
    };
    es.addEventListener('hello', () => setLive(true));
    es.addEventListener('issue.updated', (e) => {
      const { issue: raw, change } = JSON.parse((e as MessageEvent).data) as Extract<ServerEvent, { type: 'issue.updated' }>;
      const issue = mapIssue(raw);
      setIssues((prev) => {
        const i = prev.findIndex((x) => x.id === issue.id);
        if (i === -1) return [...prev, issue];
        const next = prev.slice();
        next[i] = issue;
        return next;
      });
      known.current?.set(issue.id, issue.reportCount);
      if (change === 'created' || change === 'merged' || change === 'confirmed') markFresh(issue.id);
      if (change === 'assigned' || change === 'status') refreshNotes();
      setLastUpdated(Date.now()); // also reloads the open detail card
    });
    es.addEventListener('stats.updated', (e) => {
      setStats((JSON.parse((e as MessageEvent).data) as Extract<ServerEvent, { type: 'stats.updated' }>).stats);
    });
    // EventSource reconnects by itself; until it does, fall back to fast polling.
    es.onerror = () => setLive(false);
    return () => {
      es.close();
      if (notesTimer) clearTimeout(notesTimer);
      setLive(false);
    };
  }, [client, audience]);

  const setStatus = useCallback(async (id: string, status: IssueStatus) => {
    if (!client) return;
    setIssues((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i))); // optimistic
    try {
      await client.api.patchIssue(id, status);
    } finally {
      await refresh();
    }
  }, [client, refresh]);

  const setSeverity = useCallback(async (id: string, severity: Severity | null) => {
    if (!client) return;
    try {
      await client.api.setSeverity(id, severity);
    } finally {
      await refresh();
    }
  }, [client, refresh]);

  const dismiss = useCallback(async (id: string, reason: DismissReason) => {
    if (!client) return;
    setIssues((prev) => prev.map((i) => (i.id === id ? { ...i, status: 'dismissed' as const } : i))); // optimistic
    try {
      await client.api.dismissIssue(id, reason);
    } finally {
      await refresh();
    }
  }, [client, refresh]);

  const assign = useCallback(async (id: string, department: DepartmentId | null) => {
    if (!client) return;
    setIssues((prev) => prev.map((i) => {
      if (i.id !== id) return i;
      const next = { ...i, assignedTo: department ?? undefined, assignedAt: department ? new Date().toISOString() : undefined };
      return department && i.status === 'open' ? { ...next, status: 'in_progress' as const } : next;
    })); // optimistic
    try {
      await client.api.assignIssue(id, department);
    } finally {
      await refresh();
    }
  }, [client, refresh]);

  /** Bulk version of assign: one optimistic update, then all requests, then a single refresh. */
  const assignMany = useCallback(async (pairs: { id: string; department: DepartmentId }[]) => {
    if (!client || !pairs.length) return;
    const byId = new Map(pairs.map((p) => [p.id, p.department]));
    const now = new Date().toISOString();
    setIssues((prev) => prev.map((i) => {
      const department = byId.get(i.id);
      if (!department) return i;
      return { ...i, assignedTo: department, assignedAt: now, status: i.status === 'open' ? ('in_progress' as const) : i.status };
    })); // optimistic
    try {
      await Promise.all(pairs.map((p) => client.api.assignIssue(p.id, p.department)));
    } finally {
      await refresh();
    }
  }, [client, refresh]);

  const departmentAction = useCallback(async (id: string, action: DepartmentAction, note?: string) => {
    if (!client) return;
    setIssues((prev) => prev.map((i) => {
      if (i.id !== id) return i;
      return action === 'resolve' ? { ...i, status: 'resolved' as const } : { ...i, status: 'open' as const, assignedTo: undefined };
    })); // optimistic
    try {
      await client.api.departmentAction(id, action, note);
    } finally {
      await refresh();
    }
  }, [client, refresh]);

  const markRead = useCallback(async (ids?: string[]) => {
    if (!client) return;
    setNotifications((prev) => prev.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n))); // optimistic
    await client.api.markNotificationsRead(audience, ids);
  }, [client, audience]);

  const scoped = useMemo(
    () => (audience === 'admin' ? issues : issues.filter((i) => (i as Issue & ProposedIssueFields).assignedTo === audience)),
    [issues, audience],
  );

  return {
    api: client?.api ?? null,
    connection: client?.connection ?? null,
    issues: scoped,
    stats,
    error,
    lastUpdated,
    freshIds,
    notifications,
    setStatus,
    setSeverity,
    dismiss,
    assign,
    assignMany,
    departmentAction,
    markRead,
    refresh,
  };
}

/** Loads issue + merged reports; reloads whenever the list is refreshed. */
export function useIssueDetail(api: Api | null, id: string | null, tick: number | null) {
  const [detail, setDetail] = useState<(IssueDetail & { history: IssueEvent[] }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!api || !id) return; // stale detail is hidden below by the id check
    let cancelled = false;
    Promise.all([api.getIssue(id), api.getIssueHistory(id).catch(() => [])])
      .then(([d, history]) => { if (!cancelled) { setDetail({ ...d, history }); setError(null); } })
      .catch((e: Error) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [api, id, tick]);
  return { detail: detail?.issue.id === id ? detail : null, error };
}
