import { Hono } from 'hono';
import { ERR } from '../tr.ts';
import { requireCitizen, requireRole, type AuthVars } from '../auth.ts';
import { publish } from '../events.ts';
import { notifyStatusChange } from '../push.ts';
import { computePriority, distanceM, newId, withFreshPriority } from '../rules.ts';
import { computeStats } from '../stats.ts';
import { store } from '../store.ts';
import type { StoredUser } from '../store.ts';
import {
  CATEGORY_IDS,
  DIRECTORATE_IDS,
  ISSUE_STATUSES,
  RETURN_REASONS,
  type AssignmentChange,
  type AssignSuggestedResponse,
  type CategoryId,
  type DirectorateId,
  type Issue,
  type IssueEvent,
  type IssueStatus,
  type Notification,
  type NotificationAudience,
  type NotificationKind,
  type ReturnReason,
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
/** Status history author; staff carry their unit so the history knows which unit acted. */
const author = (u: StoredUser | null) =>
  u ? { id: u.id, displayName: u.displayName, ...(u.role === 'staff' && u.directorate ? { directorate: u.directorate } : {}) } : null;

/** Returns the issue with a new status and a history entry (resolvedAt set on close, cleared on reopen). */
function withStatus(issue: Issue, to: IssueStatus, by: StoredUser | null, at: string): Issue {
  const { resolvedAt: _old, ...rest } = issue;
  const closed = to === 'resolved' || to === 'dismissed';
  return withFreshPriority({
    ...rest,
    status: to,
    updatedAt: at,
    ...(closed ? { resolvedAt: at } : {}),
    statusHistory: [...issue.statusHistory, { from: issue.status, to, at, by: author(by) }],
  });
}

/** Returns the issue routed to `to` (null = back to the inbox), with a history entry. */
function withRouting(issue: Issue, to: DirectorateId | null, by: StoredUser, kind: AssignmentChange['kind'], at: string, extra: { reason?: ReturnReason; note?: string } = {}): Issue {
  return {
    ...issue,
    directorate: to,
    updatedAt: at,
    assignmentHistory: [...issue.assignmentHistory, { kind, from: issue.directorate, to, at, by: actor(by), ...extra }],
  };
}

function notification(audience: NotificationAudience, kind: NotificationKind, issue: Issue, department: DirectorateId, at: string, note?: string): Notification {
  return { id: newId('ntf'), createdAt: at, audience, kind, issueId: issue.id, issueTitle: issue.title, department, ...(note ? { note } : {}), read: false };
}

/**
 * Routes one issue (inside the dedupe lock). Assigning an open issue starts the work
 * (open → in_progress, no acceptance step); null takes it back to the inbox, status unchanged.
 */
function assignOne(issue: Issue, to: DirectorateId | null, by: StoredUser, at: string): { next: Issue; notes: Notification[]; statusChanged: boolean } | null {
  const prev = issue.directorate;
  if (prev === to) return null;
  const notes: Notification[] = [];
  let next = withRouting(issue, to, by, to ? 'assigned' : 'unassigned', at);
  let statusChanged = false;
  if (to && next.status === 'open') {
    next = withStatus(next, 'in_progress', by, at);
    statusChanged = true;
  }
  if (to) notes.push(notification(to, 'assigned', next, to, at));
  if (prev) notes.push(notification(prev, 'unassigned', next, prev, at));
  return { next: withFreshPriority(next), notes, statusChanged };
}

/** Events, stats and pushes after a change (outside the lock; push problems never fail the request). */
async function announce(next: Issue, opts: { routed: boolean; statusChanged: boolean }) {
  if (opts.routed) publish({ type: 'issue.updated', change: 'assigned', issue: next });
  if (opts.statusChanged) {
    publish({ type: 'issue.updated', change: 'status', issue: next });
    void notifyStatusChange(next, next.status).catch((err) => console.warn(`[push] ${(err as Error).message}`));
  }
}

/**
 * POST /api/issues/assign-suggested → AssignSuggestedResponse. "Tümünü önerilene gönder": every
 * unassigned, not closed issue goes to its suggested unit ("other" has none and stays).
 */
issues.post('/assign-suggested', requireRole('coordinator', 'admin'), async (c) => {
  const user = c.get('user')!;
  const at = new Date().toISOString();
  const result = await store.withDedupeLock(async () => {
    const inbox = (await store.listIssues()).filter((i) => i.directorate === null && !isClosed(i));
    const done: { next: Issue; statusChanged: boolean }[] = [];
    const notes: Notification[] = [];
    for (const issue of inbox) {
      if (!issue.suggestedDirectorate) continue;
      const r = assignOne(issue, issue.suggestedDirectorate, user, at)!;
      await store.upsertIssue(r.next);
      done.push(r);
      notes.push(...r.notes);
    }
    await store.addNotifications(notes);
    return { done, skipped: inbox.length - done.length };
  });
  for (const r of result.done) await announce(r.next, { routed: true, statusChanged: r.statusChanged });
  if (result.done.some((r) => r.statusChanged)) publish({ type: 'stats.updated', stats: await computeStats() });
  return c.json({ assigned: result.done.length, skipped: result.skipped, issues: result.done.map((r) => r.next) } satisfies AssignSuggestedResponse);
});

/**
 * POST /api/issues/:id/assign { directorate: DirectorateId | null } → Issue. Koordinatör/admin send
 * it to any unit (an open issue becomes in_progress) or, with null, take it back to the inbox.
 */
issues.post('/:id/assign', requireRole('coordinator', 'admin'), async (c) => {
  const user = c.get('user')!;
  const body = (await c.req.json().catch(() => null)) as { directorate?: unknown } | null;
  const to = body?.directorate;
  if (to !== null && (typeof to !== 'string' || !(DIRECTORATE_IDS as readonly string[]).includes(to))) {
    return c.json({ error: ERR.badDirectorate(DIRECTORATE_IDS) }, 400);
  }
  const result = await store.withDedupeLock(async () => {
    const issue = await store.getIssue(c.req.param('id'));
    if (!issue) return { status: 404 as const };
    if (to && isClosed(issue)) return { status: 409 as const };
    const r = assignOne(issue, to as DirectorateId | null, user, new Date().toISOString());
    if (!r) return { status: 200 as const, issue: withFreshPriority(issue), changed: null };
    await store.upsertIssue(r.next);
    await store.addNotifications(r.notes);
    return { status: 200 as const, issue: r.next, changed: r };
  });
  if (result.status === 404) return c.json({ error: ERR.issueNotFound }, 404);
  if (result.status === 409) return c.json({ error: ERR.cannotAssignClosed }, 409);
  if (result.changed) {
    await announce(result.issue, { routed: true, statusChanged: result.changed.statusChanged });
    if (result.changed.statusChanged) publish({ type: 'stats.updated', stats: await computeStats() });
  }
  return c.json(result.issue);
});

/**
 * POST /api/issues/:id/return { reason?, note? } → Issue. Staff of the assigned unit send it back to
 * the Koordinatör's inbox: "Başka bir birimin sorumluluk alanı" (other_department, default) or
 * "Onarılamadı" (cannot_repair). The issue becomes open again.
 */
issues.post('/:id/return', requireRole('staff'), async (c) => {
  const user = c.get('user')!;
  const body = (await c.req.json().catch(() => null)) as { reason?: unknown; note?: unknown } | null;
  const reason = body?.reason ?? 'other_department';
  if (typeof reason !== 'string' || !(RETURN_REASONS as readonly string[]).includes(reason)) {
    return c.json({ error: ERR.badReturnReason(RETURN_REASONS) }, 400);
  }
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 300) : '';
  const result = await store.withDedupeLock(async () => {
    const issue = await store.getIssue(c.req.param('id'));
    if (!issue) return { status: 404 as const };
    const from = issue.directorate;
    if (!from) return { status: 409 as const };
    if (!user.directorate || from !== user.directorate) return { status: 403 as const };
    if (isClosed(issue)) return { status: 410 as const };
    const at = new Date().toISOString();
    let next = withRouting(issue, null, user, 'returned', at, { reason: reason as ReturnReason, ...(note ? { note } : {}) });
    const statusChanged = next.status !== 'open';
    if (statusChanged) next = withStatus(next, 'open', user, at);
    next = withFreshPriority(next);
    await store.upsertIssue(next);
    await store.addNotifications([notification('admin', reason as ReturnReason, next, from, at, note || undefined)]);
    return { status: 200 as const, issue: next, statusChanged };
  });
  if (result.status === 404) return c.json({ error: ERR.issueNotFound }, 404);
  if (result.status === 409) return c.json({ error: ERR.notAssigned }, 409);
  if (result.status === 410) return c.json({ error: ERR.cannotReturnClosed }, 409);
  if (result.status === 403) return c.json({ error: ERR.notYourDirectorate }, 403);
  // No push for going back to open (reopen pushes are off), so only events.
  publish({ type: 'issue.updated', change: 'assigned', issue: result.issue });
  if (result.statusChanged) {
    publish({ type: 'issue.updated', change: 'status', issue: result.issue });
    publish({ type: 'stats.updated', stats: await computeStats() });
  }
  return c.json(result.issue);
});

/**
 * GET /api/issues/:id/history → { events: IssueEvent[] }, oldest first. Staff and unit actions
 * derived from statusHistory + assignmentHistory. A status change made by the same routing step
 * (assigning starts the work, returning reopens) is folded into that step.
 */
issues.get('/:id/history', async (c) => {
  const issue = await store.getIssue(c.req.param('id'));
  if (!issue) return c.json({ error: ERR.issueNotFound }, 404);
  const events: IssueEvent[] = [];
  const routingTimes = new Set(issue.assignmentHistory.map((h) => h.at));
  issue.assignmentHistory.forEach((h, k) => {
    const base = { id: `${issue.id}-a${k}`, issueId: issue.id, at: h.at, by: h.by };
    if (h.kind === 'assigned') events.push({ ...base, kind: 'assigned', actor: 'admin', department: h.to!, ...(h.from ? { fromDepartment: h.from } : {}) });
    else if (h.kind === 'unassigned') events.push({ ...base, kind: 'unassigned', actor: 'admin', department: h.from! });
    else events.push({ ...base, kind: h.reason ?? 'other_department', actor: h.from!, department: h.from!, ...(h.note ? { note: h.note } : {}) });
  });
  const STATUS_EVENT = { in_progress: 'started', resolved: 'resolved', open: 'reopened', dismissed: 'dismissed' } as const;
  issue.statusHistory.forEach((h, k) => {
    if (h.from === null || routingTimes.has(h.at)) return; // creation, or part of a routing step
    const unit = h.by?.directorate;
    events.push({
      id: `${issue.id}-s${k}`,
      issueId: issue.id,
      at: h.at,
      kind: STATUS_EVENT[h.to],
      actor: unit ?? 'admin',
      ...(h.by ? { by: { id: h.by.id, displayName: h.by.displayName } } : {}),
      ...(unit ? { department: unit } : {}),
    });
  });
  events.sort((a, b) => a.at.localeCompare(b.at));
  return c.json({ events });
});

/**
 * PATCH /api/issues/:id { status }. Koordinatör/admin: any issue, any status. Staff: only issues
 * assigned to their unit, and never "dismissed" (Geçersiz is the Koordinatör's call). When a unit
 * resolves an issue the Koordinatör desk gets a notification.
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

  const at = new Date().toISOString();
  const next = withStatus(issue, status as IssueStatus, editor, at);
  await store.upsertIssue(next);
  if (editor?.role === 'staff' && status === 'resolved' && editor.directorate) {
    await store.addNotifications([notification('admin', 'resolved', next, editor.directorate, at)]);
  }
  await announce(next, { routed: false, statusChanged: true });
  publish({ type: 'stats.updated', stats: await computeStats() });
  return c.json(next);
});
