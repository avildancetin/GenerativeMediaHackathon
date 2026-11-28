import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { connect, detectDataMode, subscribeToEvents, type Api, type Connection } from '../api/client';
import type { Issue, IssueDetail, IssueStatus, Severity, Stats } from '../types/contract';
import type { Audience, DepartmentAction, DepartmentId, DismissReason, Notification, ProposedIssueFields } from '../types/proposed';

const POLL_MS = Number(import.meta.env.VITE_POLL_MS) || 4000;
/** With the live event stream connected, polling is only a safety net. */
const LIVE_POLL_MS = 30_000;
const FRESH_MS = 6000;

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
  const [live, setLive] = useState(false);
  /** Last failed staff action, with the backend's Turkish message, for the toast. */
  const [actionError, setActionError] = useState<string | null>(null);
  const known = useRef<Map<string, number> | null>(null); // id -> reportCount

  // Backend down at start (VITE_DATA_SOURCE=api, the default): say so and retry every few seconds
  // until it answers, instead of showing test data.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = () => {
      connect()
        .then((c) => {
          if (cancelled) return;
          setError(null);
          setClient(c);
        })
        .catch(() => {
          if (cancelled) return;
          setError('Sunucuya bağlanılamadı. Yeniden deneniyor…');
          timer = setTimeout(attempt, 3000);
        });
    };
    attempt();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  // Fell back to fixtures (backend down or slow at start)? Keep checking, and switch to the backend
  // as soon as it answers, so staff never keep working on test data by accident.
  useEffect(() => {
    if (client?.connection.mode !== 'fixtures') return;
    const t = setInterval(async () => {
      const detected = await detectDataMode().catch(() => null);
      if (detected?.mode === 'api') setClient(await connect());
    }, 10_000);
    return () => clearInterval(t);
  }, [client]);

  /** Runs a staff action; a failure shows its message instead of disappearing, then refetches. */
  const run = useCallback(async (action: () => Promise<unknown>) => {
    try {
      await action();
      setActionError(null);
    } catch (e) {
      setActionError((e as Error).message || 'İşlem tamamlanamadı.');
    }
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

  // Against the backend, GET /api/events pushes every change; refetch (debounced) when one arrives.
  useEffect(() => {
    if (client?.connection.mode !== 'api') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeToEvents(
      () => {
        clearTimeout(timer);
        timer = setTimeout(refresh, 250);
      },
      setLive,
    );
    return () => {
      clearTimeout(timer);
      unsubscribe();
      setLive(false);
    };
  }, [client, refresh, run]);

  useEffect(() => {
    if (!client) return;
    refresh();
    const t = setInterval(refresh, live ? LIVE_POLL_MS : POLL_MS);
    return () => clearInterval(t);
  }, [client, refresh, live]);

  const setStatus = useCallback(async (id: string, status: IssueStatus) => {
    if (!client) return;
    setIssues((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i))); // optimistic
    await run(() => client.api.patchIssue(id, status));
    await refresh();
  }, [client, refresh, run]);

  const setSeverity = useCallback(async (id: string, severity: Severity | null) => {
    if (!client) return;
    await run(() => client.api.setSeverity(id, severity));
    await refresh();
  }, [client, refresh, run]);

  const dismiss = useCallback(async (id: string, reason: DismissReason) => {
    if (!client) return;
    setIssues((prev) => prev.map((i) => (i.id === id ? { ...i, status: 'dismissed' as const } : i))); // optimistic
    await run(() => client.api.dismissIssue(id, reason));
    await refresh();
  }, [client, refresh, run]);

  const assign = useCallback(async (id: string, department: DepartmentId | null) => {
    if (!client) return;
    setIssues((prev) => prev.map((i) => {
      if (i.id !== id) return i;
      const next = { ...i, assignedTo: department ?? undefined, assignedAt: department ? new Date().toISOString() : undefined };
      return department && i.status === 'open' ? { ...next, status: 'in_progress' as const } : next;
    })); // optimistic
    await run(() => client.api.assignIssue(id, department));
    await refresh();
  }, [client, refresh, run]);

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
    await run(() => Promise.all(pairs.map((p) => client.api.assignIssue(p.id, p.department))));
    await refresh();
  }, [client, refresh, run]);

  const departmentAction = useCallback(async (id: string, action: DepartmentAction, note?: string) => {
    if (!client) return;
    setIssues((prev) => prev.map((i) => {
      if (i.id !== id) return i;
      return action === 'resolve' ? { ...i, status: 'resolved' as const } : { ...i, status: 'open' as const, assignedTo: undefined };
    })); // optimistic
    await run(() => client.api.departmentAction(id, action, note));
    await refresh();
  }, [client, refresh, run]);

  const markRead = useCallback(async (ids?: string[]) => {
    if (!client) return;
    setNotifications((prev) => prev.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n))); // optimistic
    await client.api.markNotificationsRead(audience, ids).catch(() => {}); // read state is cosmetic; next fetch corrects it
  }, [client, audience]);

  const scoped = useMemo(
    () => (audience === 'admin' ? issues : issues.filter((i) => (i as Issue & ProposedIssueFields).assignedTo === audience)),
    [issues, audience],
  );

  return {
    api: client?.api ?? null,
    connection: client?.connection ?? null,
    live,
    actionError,
    clearActionError: () => setActionError(null),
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
  const [detail, setDetail] = useState<IssueDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!api || !id) return; // stale detail is hidden below by the id check
    let cancelled = false;
    api.getIssue(id)
      .then((d) => { if (!cancelled) { setDetail(d); setError(null); } })
      .catch((e: Error) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [api, id, tick]);
  return { detail: detail?.issue.id === id ? detail : null, error };
}
