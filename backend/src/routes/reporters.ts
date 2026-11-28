import { Hono } from 'hono';
import { POINTS, pointsFor } from '../rules.ts';
import { store } from '../store.ts';
import { BADGES_TR } from '../tr.ts';
import type { Badge, ReporterProfile } from '../types.ts';

export const reporters = new Hono();

const BADGES = BADGES_TR;

/** Derived on read from reports + issue status, so points can never drift out of sync. */
export async function reporterProfile(reporterId: string): Promise<ReporterProfile> {
  const mine = await store.listReports({ reporterId });
  const accepted = mine.filter((r) => r.verdict === 'accepted').length;
  const merged = mine.filter((r) => r.verdict === 'merged').length;
  const issueIds = new Set(mine.map((r) => r.issueId).filter((x): x is string => !!x));
  const issues = await Promise.all([...issueIds].map((id) => store.getIssue(id)));
  const issuesResolved = issues.filter((i) => i?.status === 'resolved').length;
  const points = mine.reduce((s, r) => s + pointsFor(r.verdict), 0) + issuesResolved * POINTS.resolvedBonus;

  const badges: Badge[] = [];
  if (mine.length > 0) badges.push(BADGES.first);
  if (accepted + merged >= 5) badges.push(BADGES.spotter);
  if (accepted + merged >= 20) badges.push(BADGES.guardian);
  if (merged > 0) badges.push(BADGES.confirmer);
  if (issuesResolved > 0) badges.push(BADGES.fixer);
  if (mine.some((r) => r.issueId && r.analysis.severity === 5)) badges.push(BADGES.hazard);

  const displayName = (await store.getUser(reporterId))?.displayName;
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

reporters.get('/:reporterId', async (c) => c.json(await reporterProfile(c.req.param('reporterId'))));
