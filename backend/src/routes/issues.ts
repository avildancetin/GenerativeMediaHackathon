import { Hono } from 'hono';
import { ERR } from '../tr.ts';
import { citizenNeedsName, requireRole, type AuthVars } from '../auth.ts';
import { publish } from '../events.ts';
import { notifyStatusChange } from '../push.ts';
import { computePriority, distanceM, withFreshPriority } from '../rules.ts';
import { computeStats } from '../stats.ts';
import { store } from '../store.ts';
import { CATEGORY_IDS, ISSUE_STATUSES, type CategoryId, type Issue, type IssueStatus } from '../types.ts';

export const issues = new Hono<AuthVars>();

/** Accepts a single value or a comma list, e.g. status=open,in_progress. */
function parseList<T extends string>(raw: string | undefined, allowed: readonly T[]): T[] | null | 'invalid' {
  if (!raw) return null;
  const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return parts.every((p) => (allowed as readonly string[]).includes(p)) ? (parts as T[]) : 'invalid';
}

issues.get('/', async (c) => {
  const q = c.req.query();
  const statuses = parseList<IssueStatus>(q.status, ISSUE_STATUSES);
  const categories = parseList<CategoryId>(q.category, CATEGORY_IDS);
  if (statuses === 'invalid') return c.json({ error: ERR.badEnum('status', ISSUE_STATUSES) }, 400);
  if (categories === 'invalid') return c.json({ error: ERR.badEnum('category', CATEGORY_IDS) }, 400);

  let near: { lat: number; lng: number } | null = null;
  if (q.near) {
    const [lat, lng] = q.near.split(',').map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return c.json({ error: ERR.badNear }, 400);
    near = { lat: lat!, lng: lng! };
  }
  const radius = Number(q.radius) > 0 ? Number(q.radius) : 1000;
  const limit = Math.max(1, Math.min(500, Number(q.limit) || 200));

  const now = new Date();
  const list = (await store.listIssues({ ...(statuses ? { statuses } : {}), ...(categories ? { categories } : {}) }))
    .filter((i) => !near || distanceM(near, i.location) <= radius)
    .map((i) => withFreshPriority(i, now))
    .sort((a, b) => b.priorityScore - a.priorityScore || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);

  return c.json({ issues: list });
});

issues.get('/:id', async (c) => {
  const issue = await store.getIssue(c.req.param('id'));
  if (!issue) return c.json({ error: ERR.issueNotFound }, 404);
  const reports = await store.listReports({ issueId: issue.id }); // newest first
  return c.json({ issue: withFreshPriority(issue), reports });
});

/**
 * POST /api/issues/:id/confirm { reporterId } → Issue. "Ben de gördüm": confirm without a photo.
 * No login needed; a logged-in caller is identified by the account id. Idempotent per reporterId.
 */
issues.post('/:id/confirm', async (c) => {
  const body = ((await c.req.json().catch(() => null)) ?? {}) as { reporterId?: unknown };
  const user = c.get('user');
  if (citizenNeedsName(user)) return c.json({ error: ERR.nameRequired }, 403);
  const reporterId = user?.id ?? (typeof body.reporterId === 'string' ? body.reporterId.trim().slice(0, 100) : '');
  if (!reporterId || reporterId === 'anonymous') return c.json({ error: ERR.reporterIdRequired }, 400);

  // Same lock as the dedupe stage: a confirmation and a merged photo report must not both
  // read reportCount N and write N + 1.
  const result = await store.withDedupeLock(async () => {
    const issue = await store.getIssue(c.req.param('id'));
    if (!issue) return { status: 404 as const };
    if (issue.status === 'resolved' || issue.status === 'dismissed') return { status: 409 as const };

    // Someone who already reported it with a photo is already counted.
    const ownReports = await store.listReports({ issueId: issue.id, reporterId, limit: 1 });
    if (ownReports.length || !(await store.addConfirmation(issue.id, reporterId))) {
      return { status: 200 as const, issue: withFreshPriority(issue), changed: false };
    }

    const reportCount = issue.reportCount + 1;
    const next: Issue = {
      ...issue,
      reportCount,
      confirmCount: (issue.confirmCount ?? 0) + 1,
      updatedAt: new Date().toISOString(),
      ...computePriority({ severity: issue.severity, reportCount, category: issue.category, createdAt: issue.createdAt }),
    };
    await store.upsertIssue(next);
    return { status: 200 as const, issue: next, changed: true };
  });

  if (result.status === 404) return c.json({ error: ERR.issueNotFound }, 404);
  if (result.status === 409) return c.json({ error: ERR.cannotConfirmClosed }, 409);
  if (result.changed) publish({ type: 'issue.updated', change: 'confirmed', issue: result.issue });
  return c.json(result.issue);
});

issues.patch('/:id', requireRole('staff', 'admin'), async (c) => {
  const issue = await store.getIssue(c.req.param('id'));
  if (!issue) return c.json({ error: ERR.issueNotFound }, 404);
  const body = (await c.req.json().catch(() => null)) as { status?: unknown } | null;
  const status = body?.status;
  if (typeof status !== 'string' || !(ISSUE_STATUSES as readonly string[]).includes(status)) {
    return c.json({ error: ERR.badStatusBody(ISSUE_STATUSES) }, 400);
  }
  // Same status again (double click, retry): no history entry, no notification, no event.
  if (status === issue.status) return c.json(withFreshPriority(issue));

  const now = new Date().toISOString();
  const closed = status === 'resolved' || status === 'dismissed';
  const user = c.get('user'); // null only when DISABLE_STAFF_AUTH=true
  const { resolvedAt: _old, ...rest } = issue;
  const next: Issue = withFreshPriority({
    ...rest,
    status: status as IssueStatus,
    updatedAt: now,
    ...(closed ? { resolvedAt: now } : {}), // cleared again on reopen
    statusHistory: [
      ...issue.statusHistory,
      { from: issue.status, to: status as IssueStatus, at: now, by: user ? { id: user.id, displayName: user.displayName } : null },
    ],
  });
  await store.upsertIssue(next);
  publish({ type: 'issue.updated', change: 'status', issue: next });
  publish({ type: 'stats.updated', stats: await computeStats() });
  // Fire and forget: a push problem must never fail or slow down the staff action.
  void notifyStatusChange(next, next.status).catch((err) => console.warn(`[push] ${(err as Error).message}`));
  return c.json(next);
});
