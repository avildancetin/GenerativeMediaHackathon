import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { api } from '@/api';
import type { CategoryId, Issue, Report, ReporterProfile } from '@/api/types';
import { categoryLabel } from '@/i18n/tr';
import { getConfirmations, getMyReportIds } from '@/lib/my-reports';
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
    const reporterId = await getReporterId();
    const [ids, confirmations, profile] = await Promise.all([getMyReportIds(), getConfirmations(), api.getReporter(reporterId)]);

    const reported = await Promise.all(
      ids.map(async (id): Promise<MyItem | null> => {
        try {
          const report = await api.getReport(id);
          const issue = report.issueId ? (await api.getIssue(report.issueId)).issue : null;
          const category = issue?.category ?? report.analysis.category;
          return { key: report.id, kind: 'reported', title: categoryLabel(category), category, photoUrl: report.photoUrl, date: report.createdAt, issue, report };
        } catch {
          return null; // unknown to the server now (e.g. mock reset): skip
        }
      }),
    );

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
    return { profile: profile as ReporterProfile, items };
  });

  useFocusEffect(
    useCallback(() => {
      void state.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  return state;
}
