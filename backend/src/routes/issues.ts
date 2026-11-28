import { Hono } from 'hono';
import { ERR } from '../tr.ts';
import { requireCitizen, requireRole, type AuthVars } from '../auth.ts';
import { publish } from '../events.ts';
import { notifyStatusChange } from '../push.ts';
import { computePriority, distanceM, withFreshPriority } from '../rules.ts';
import { computeStats } from '../stats.ts';
import { store } from '../store.ts';
import type { StoredUser } from '../store.ts';
import {
  CATEGORY_IDS,
  DIRECTORATE_IDS,
  ISSUE_STATUSES,
  type AssignSuggestedResponse,
  type CategoryId,
  type DirectorateId,
  type Issue,
  type IssueStatus,
} from '../types.ts';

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
  // directorate=fen_isleri,iski or directorate=unassigned (the Koordinatör's inbox)
  const directorates = parseList<DirectorateId | 'unassigned'>(q.directorate, [...DIRECTORATE_IDS, 'unassigned']);
  if (directorates === 'invalid') return c.json({ error: ERR.badEnum('directorate', [...DIRECTORATE_IDS, 'unassigned']) }, 400);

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
    .filter((i) => !directorates || directorates.includes(i.directorate ?? 'unassigned'))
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
 * POST /api/issues/:id/confirm → Issue. "Ben de gördüm": confirm without a photo.
 * Needs a logged-in citizen with a name; counted once per account.
 */
issues.post('/:id/confirm', requireCitizen({ needsName: true }), async (c) => {
  const reporterId = c.get('user')!.id;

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

const isClosed = (i: Issue) => i.status === 'resolved' || i.status === 'dismissed';
const actor = (u: StoredUser) => ({ id: u.id, displayName: u.displayName });

/** Returns the issue routed to `to` (null = back to the inbox), with a history entry. */
function route(issue: Issue, to: DirectorateId | null, by: StoredUser, kind: 'assigned' | 'returned', note?: string): Issue {
  const at = new Date().toISOString();
  return {
    ...issue,
    directorate: to,
    updatedAt: at,
    assignmentHistory: [...issue.assignmentHistory, { kind, from: issue.directorate, to, at, by: actor(by), ...(note ? { note } : {}) }],
  };
}

/**
 * POST /api/issues/assign-suggested → AssignSuggestedResponse. Koordinatör's "Tümünü önerilene
 * gönder": every unassigned, not closed issue goes to its suggested unit. "other" has no
 * suggestion and stays in the inbox. Registered before '/:id/...' routes for clarity.
 */
issues.post('/assign-suggested', requireRole('coordinator', 'admin'), async (c) => {
  const user = c.get('user')!;
  const result = await store.withDedupeLock(async () => {
    const inbox = (await store.listIssues()).filter((i) => i.directorate === null && !isClosed(i));
    const changed: Issue[] = [];
    for (const issue of inbox) {
      if (!issue.suggestedDirectorate) continue;
      const next = route(issue, issue.suggestedDirectorate, user, 'assigned');
      await store.upsertIssue(next);
      changed.push(withFreshPriority(next));
    }
    return { assigned: changed.length, skipped: inbox.length - changed.length, issues: changed } satisfies AssignSuggestedResponse;
  });
  for (const issue of result.issues) publish({ type: 'issue.updated', change: 'assigned', issue });
  return c.json(result);
});

/** POST /api/issues/:id/assign { directorate } → Issue. Koordinatör/admin send it to any unit. */
issues.post('/:id/assign', requireRole('coordinator', 'admin'), async (c) => {
  const user = c.get('user')!;
  const body = (await c.req.json().catch(() => null)) as { directorate?: unknown } | null;
  const to = body?.directorate;
  if (typeof to !== 'string' || !(DIRECTORATE_IDS as readonly string[]).includes(to)) {
    return c.json({ error: ERR.badDirectorate(DIRECTORATE_IDS) }, 400);
  }
  const result = await store.withDedupeLock(async () => {
    const issue = await store.getIssue(c.req.param('id'));
    if (!issue) return { status: 404 as const };
    if (isClosed(issue)) return { status: 409 as const };
    if (issue.directorate === to) return { status: 200 as const, issue, changed: false };
    const next = route(issue, to as DirectorateId, user, 'assigned');
    await store.upsertIssue(next);
    return { status: 200 as const, issue: next, changed: true };
  });
  if (result.status === 404) return c.json({ error: ERR.issueNotFound }, 404);
  if (result.status === 409) return c.json({ error: ERR.cannotAssignClosed }, 409);
  if (result.changed) publish({ type: 'issue.updated', change: 'assigned', issue: withFreshPriority(result.issue) });
  return c.json(withFreshPriority(result.issue));
});

/**
 * POST /api/issues/:id/return { note? } → Issue. "Birime ait değil": staff of the unit the issue is
 * assigned to send it back to the Koordinatör's inbox.
 */
issues.post('/:id/return', requireRole('staff'), async (c) => {
  const user = c.get('user')!;
  const body = (await c.req.json().catch(() => null)) as { note?: unknown } | null;
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 300) : '';
  const result = await store.withDedupeLock(async () => {
    const issue = await store.getIssue(c.req.param('id'));
    if (!issue) return { status: 404 as const };
    if (!issue.directorate) return { status: 409 as const };
    if (!user.directorate || issue.directorate !== user.directorate) return { status: 403 as const };
    const next = route(issue, null, user, 'returned', note || undefined);
    await store.upsertIssue(next);
    return { status: 200 as const, issue: next };
  });
  if (result.status === 404) return c.json({ error: ERR.issueNotFound }, 404);
  if (result.status === 409) return c.json({ error: ERR.notAssigned }, 409);
  if (result.status === 403) return c.json({ error: ERR.notYourDirectorate }, 403);
  publish({ type: 'issue.updated', change: 'assigned', issue: withFreshPriority(result.issue) });
  return c.json(withFreshPriority(result.issue));
});

/**
 * PATCH /api/issues/:id { status }. Koordinatör/admin: any issue, any status. Staff: only issues
 * assigned to their unit, and never "dismissed" (Geçersiz is the Koordinatör's call).
 */
issues.patch('/:id', requireRole('staff', 'coordinator', 'admin'), async (c) => {
  const issue = await store.getIssue(c.req.param('id'));
  if (!issue) return c.json({ error: ERR.issueNotFound }, 404);
  const body = (await c.req.json().catch(() => null)) as { status?: unknown } | null;
  const status = body?.status;
  if (typeof status !== 'string' || !(ISSUE_STATUSES as readonly string[]).includes(status)) {
    return c.json({ error: ERR.badStatusBody(ISSUE_STATUSES) }, 400);
  }
  const editor = c.get('user'); // null only when DISABLE_STAFF_AUTH=true
  if (editor?.role === 'staff') {
    if (!editor.directorate || issue.directorate !== editor.directorate) return c.json({ error: ERR.notYourDirectorate }, 403);
    if (status === 'dismissed') return c.json({ error: ERR.staffCannotDismiss }, 403);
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
