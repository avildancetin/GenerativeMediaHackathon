import { Hono } from 'hono';
import { POINTS, pointsFor } from '../rules.ts';
import { store } from '../store.ts';
import type { Badge, ReporterProfile } from '../types.ts';

export const reporters = new Hono();

const BADGES = {
  first: { id: 'first_report', label: 'First report', emoji: '📸', description: 'Sent your first report.' },
  spotter: { id: 'spotter', label: 'Spotter', emoji: '🔍', description: '5 reports accepted.' },
  guardian: { id: 'guardian', label: 'City guardian', emoji: '🛡️', description: '20 reports accepted.' },
  confirmer: { id: 'confirmer', label: 'Confirmer', emoji: '🤝', description: 'Confirmed a problem a neighbour reported.' },
  fixer: { id: 'fixer', label: 'Got it fixed', emoji: '🛠️', description: 'A problem you reported was resolved.' },
  hazard: { id: 'hazard_hunter', label: 'Hazard hunter', emoji: '🚨', description: 'Reported a severity 5 hazard.' },
} satisfies Record<string, Badge>;

/** Derived on read from reports + issue status, so points can never drift out of sync. */
export function reporterProfile(reporterId: string): ReporterProfile {
  const mine = store.reportsByReporter(reporterId);
  const accepted = mine.filter((r) => r.verdict === 'accepted').length;
  const merged = mine.filter((r) => r.verdict === 'merged').length;
  const issueIds = new Set(mine.map((r) => r.issueId).filter((x): x is string => !!x));
  const issuesResolved = [...issueIds].filter((id) => store.getIssue(id)?.status === 'resolved').length;
  const points = mine.reduce((s, r) => s + pointsFor(r.verdict), 0) + issuesResolved * POINTS.resolvedBonus;

  const badges: Badge[] = [];
  if (mine.length > 0) badges.push(BADGES.first);
  if (accepted + merged >= 5) badges.push(BADGES.spotter);
  if (accepted + merged >= 20) badges.push(BADGES.guardian);
  if (merged > 0) badges.push(BADGES.confirmer);
  if (issuesResolved > 0) badges.push(BADGES.fixer);
  if (mine.some((r) => r.issueId && r.analysis.severity === 5)) badges.push(BADGES.hazard);

  const displayName = store.getUser(reporterId)?.displayName;
  return {
    reporterId,
    ...(displayName ? { displayName } : {}),
    points,
    reportsSubmitted: mine.length,
    reportsAccepted: accepted,
    reportsMerged: merged,
    issuesResolved,
    badges,
  };
}

reporters.get('/:reporterId', (c) => c.json(reporterProfile(c.req.param('reporterId'))));
