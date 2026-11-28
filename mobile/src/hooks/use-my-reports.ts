import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { api } from '@/api';
import type { Issue, Report, ReporterProfile } from '@/api/types';
import { getMyReportIds } from '@/lib/my-reports';
import { getReporterId } from '@/lib/reporter-id';

import { useAsync } from './use-async';

export type MyReport = { report: Report; issue: Issue | null };

/** The citizen's own reports (with their issue's current status) and profile. Reloads on focus. */
export function useMyReports() {
  const state = useAsync(async () => {
    const reporterId = await getReporterId();
    const ids = await getMyReportIds();
    const [profile, items] = await Promise.all([
      api.getReporter(reporterId),
      Promise.all(
        ids.map(async (id): Promise<MyReport | null> => {
          try {
            const report = await api.getReport(id);
            const issue = report.issueId ? (await api.getIssue(report.issueId)).issue : null;
            return { report, issue };
          } catch {
            return null; // report no longer known to the server (e.g. mock reset): skip it
          }
        }),
      ),
    ]);
    return { profile: profile as ReporterProfile, items: items.filter((x): x is MyReport => x !== null) };
  });

  useFocusEffect(
    useCallback(() => {
      void state.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  return state;
}
