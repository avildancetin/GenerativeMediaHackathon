import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { api } from '@/api';
import type { CategoryId, Issue, Report } from '@/api/types';
import { categoryLabel } from '@/i18n/tr';
import { getConfirmations, getMyReportIds } from '@/lib/my-reports';
import { authStore } from '@/lib/auth';
import { useLiveRefresh } from '@/lib/live';
import { getReporterId } from '@/lib/reporter-id';

import { useAsync } from './use-async';

/**
 * One entry in "Bildirimlerim": a photo report I sent, or an issue I joined with "Ben de gördüm".
 * `issue` is null only for a rejected photo report.
 */
export type MyItem = {
  key: string;
  kind: 'reported' | 'joined';
  title: string;
  category: CategoryId;
  photoUrl?: string;
  date: string;
  issue: Issue | null;
  report?: Report;
};

/** My reports and joined issues, newest first, with their issue's current status. Reloads on focus. */
export function useMyReports() {
  const state = useAsync(async () => {
    // Reports belong to the signed-in citizen; a guest has none (reporting needs a sign-in).
    const accountId = authStore.get()?.user.id;
    if (!accountId) return { items: [] as MyItem[] };
    const deviceId = await getReporterId(); // earlier anonymous reports from this phone, if any
    const [ids, confirmations] = await Promise.all([getMyReportIds(), getConfirmations()]);

    // The server's list for this device id is the source of truth; ids remembered on the device fill
    // in anything it does not return (an older id, or the list endpoint being unavailable).
    const lists = await Promise.all(
      [deviceId, accountId].filter((x): x is string => !!x).map((id) => api.listReports(id).catch(() => [] as Report[])),
    );
    const listed = [...new Map(lists.flat().map((r) => [r.id, r])).values()];
    const known = new Set(listed.map((r) => r.id));
    const extra = await Promise.all(ids.filter((id) => !known.has(id)).map((id) => api.getReport(id).catch(() => null)));
    const allReports = [...listed, ...extra.filter((r): r is Report => r !== null)];

    // One request per issue, even when several of my reports were merged into it.
    const issueIds = [...new Set(allReports.map((r) => r.issueId).filter((x): x is string => !!x))];
    const issues = new Map(
      (await Promise.all(issueIds.map((id) => api.getIssue(id).then((d) => d.issue).catch(() => null))))
        .filter((i): i is Issue => i !== null)
        .map((i) => [i.id, i]),
    );

    const reported = allReports.map((report): MyItem | null => {
      const issue = report.issueId ? (issues.get(report.issueId) ?? null) : null;
      // An accepted/merged report whose issue could not be loaded is skipped, not shown as rejected.
      if (report.verdict !== 'rejected' && !issue) return null;
      const category = issue?.category ?? report.analysis.category;
      return { key: report.id, kind: 'reported', title: categoryLabel(category), category, photoUrl: report.photoUrl || issue?.coverPhotoUrl || undefined, date: report.createdAt, issue, report };
    });

    const joined = await Promise.all(
      confirmations.map(async (c): Promise<MyItem | null> => {
        try {
          const { issue } = await api.getIssue(c.id);
          return { key: `joined:${c.id}`, kind: 'joined', title: categoryLabel(issue.category), category: issue.category, photoUrl: issue.coverPhotoUrl || undefined, date: c.at, issue };
        } catch {
          return null;
        }
      }),
    );

    const items = [...reported, ...joined].filter((x): x is MyItem => x !== null).sort((a, b) => b.date.localeCompare(a.date));
    return { items };
  });

  // A status change on one of my issues, or my report finishing the pipeline, refreshes the list.
  useLiveRefresh(state.reload);

  useFocusEffect(
    useCallback(() => {
      void state.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  return state;
}
