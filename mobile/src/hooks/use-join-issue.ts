import { useEffect, useState } from 'react';

import { api } from '@/api';
import type { Issue } from '@/api/types';
import { getConfirmedIssueIds, getMyReportIds, rememberConfirmation } from '@/lib/my-reports';
import { requireCitizen } from '@/lib/auth-flow';

export type JoinState = 'unknown' | 'mine' | 'joined' | 'idle' | 'sending' | 'failed';

/**
 * "Ben de gördüm" for one issue: whether this device already reported or joined it, and the join
 * action itself (no photo). `added` is 1 after a successful join, to bump the shown report count.
 */
export function useJoinIssue(issue: Issue | null) {
  const [state, setState] = useState<JoinState>('unknown');
  const [added, setAdded] = useState(0);
  const id = issue?.id;

  useEffect(() => {
    if (!issue) return;
    let cancelled = false;
    setAdded(0);
    void (async () => {
      const [mine, joined] = await Promise.all([getMyReportIds(), getConfirmedIssueIds()]);
      if (cancelled) return;
      if (issue.reportIds.some((r) => mine.includes(r))) setState('mine');
      else if (joined.includes(issue.id)) setState('joined');
      else setState('idle');
    })();
    return () => {
      cancelled = true;
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const join = async () => {
    if (!issue || state === 'sending') return;
    // Signed out (or no name yet): sign-in first; the citizen taps again afterwards.
    if (!requireCitizen('join')) return;
    setState('sending');
    try {
      await api.confirmIssue(issue.id);
      await rememberConfirmation(issue.id);
      setAdded(1);
      setState('joined');
    } catch {
      setState('failed');
    }
  };

  return { state, join, added };
}
