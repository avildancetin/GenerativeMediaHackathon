import { useCallback, useEffect, useRef, useState } from 'react';
import { connect, type Api, type Connection } from '../api/client';
import type { Issue, IssueDetail, IssueStatus, Severity, Stats } from '../types/contract';
import type { DismissReason } from '../types/proposed';

const POLL_MS = Number(import.meta.env.VITE_POLL_MS) || 4000;
const FRESH_MS = 6000;

/** Connects once, then polls issues + stats so reports from the phone appear without a reload. */
export function useDashboard() {
  const [client, setClient] = useState<{ api: Api; connection: Connection } | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());
  const known = useRef<Map<string, number> | null>(null); // id -> reportCount

  useEffect(() => {
    connect().then(setClient).catch((e: Error) => setError(`Cannot reach backend: ${e.message}`));
  }, []);

  const refresh = useCallback(async () => {
    if (!client) return;
    try {
      const [list, s] = await Promise.all([client.api.listIssues(), client.api.getStats()]);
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
      setLastUpdated(Date.now());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [client]);

  useEffect(() => {
    if (!client) return;
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [client, refresh]);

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

  return { setSeverity, dismiss, api: client?.api ?? null, connection: client?.connection ?? null, issues, stats, error, lastUpdated, freshIds, setStatus, refresh };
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
