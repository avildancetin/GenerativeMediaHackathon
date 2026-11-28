import { Hono } from 'hono';
import { ERR } from '../tr.ts';
import { isDepartmentAccount, requireCitizen, requireRole, type AuthVars } from '../auth.ts';
import { publish } from '../events.ts';
import { notifyStatusChange } from '../push.ts';
import { computePriority, distanceM, newId, withFreshPriority } from '../rules.ts';
import { computeStats } from '../stats.ts';
import { store, type StoredUser } from '../store.ts';
import {
  CATEGORY_IDS,
  DEPARTMENT_ACTIONS,
  DEPARTMENT_IDS,
  DISMISS_REASONS,
  ISSUE_STATUSES,
  type CategoryId,
  type DepartmentAction,
  type DepartmentId,
  type DismissReason,
  type Issue,
  type IssueActivity,
  type IssueChange,
  type IssueStatus,
  type Severity,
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

// ---- staff changes (PATCH) and department actions. Contract "Departments".

const isOneOf = <T extends string>(v: unknown, allowed: readonly T[]): v is T => typeof v === 'string' && (allowed as readonly string[]).includes(v);
const byOf = (user: StoredUser | null) => (user ? { id: user.id, displayName: user.displayName } : null);

/** An activity entry by `user` (null = DISABLE_STAFF_AUTH without login). */
function activity(user: StoredUser | null, at: string, kind: IssueActivity['kind'], extra: Partial<IssueActivity> = {}): IssueActivity {
  return {
    id: newId('act'),
    at,
    kind,
    by: byOf(user),
    ...(isDepartmentAccount(user) ? { actorDepartment: user.department } : {}),
    ...extra,
  };
}

/** Mutates `next`: status, statusHistory, resolvedAt (set when closed, cleared otherwise), dismissReason. */
function moveStatus(next: Issue, to: IssueStatus, user: StoredUser | null, at: string) {
  next.statusHistory = [...next.statusHistory, { from: next.status, to, at, by: byOf(user) }];
  next.status = to;
  if (to === 'resolved' || to === 'dismissed') next.resolvedAt = at;
  else delete next.resolvedAt;
  if (to !== 'dismissed') delete next.dismissReason;
}

const STATUS_ACTIVITY: Record<IssueStatus, IssueActivity['kind']> = {
  open: 'reopened',
  in_progress: 'started',
  resolved: 'resolved',
  dismissed: 'dismissed',
};

/** One write, then the events, stats and (for status changes) the citizen push. */
async function saveAndPublish(next: Issue, change: IssueChange, statusChanged: boolean): Promise<Issue> {
  const fresh = withFreshPriority(next);
  await store.upsertIssue(fresh);
  publish({ type: 'issue.updated', change, issue: fresh });
  if (statusChanged) {
    publish({ type: 'stats.updated', stats: await computeStats() });
    // Fire and forget: a push problem must never fail or slow down the staff action.
    void notifyStatusChange(fresh, fresh.status).catch((err) => console.warn(`[push] ${(err as Error).message}`));
  }
  return fresh;
}

/**
 * PATCH /api/issues/:id { status?, dismissReason?, severity?, assignedTo? } → Issue.
 * Any dashboard account except department accounts (they use department-action).
 */
// Read-modify-write under the same lock as merges, confirmations and the privacy cover update, so a
// concurrent writer cannot be overwritten (e.g. a cover photo published while staff assign).
issues.patch('/:id', requireRole('staff', 'coordinator', 'admin'), (c) => store.withDedupeLock(async () => {
  const user = c.get('user'); // null only when DISABLE_STAFF_AUTH=true
  if (isDepartmentAccount(user)) return c.json({ error: ERR.departmentAccountNoPatch }, 403);
  const issue = await store.getIssue(c.req.param('id'));
  if (!issue) return c.json({ error: ERR.issueNotFound }, 404);
  const raw = await c.req.json().catch(() => null);
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const has = (k: string) => body[k] !== undefined;
  if (!['status', 'dismissReason', 'severity', 'assignedTo'].some(has)) return c.json({ error: ERR.emptyIssuePatch }, 400);

  // Validate everything before changing anything.
  if (has('status') && !isOneOf(body.status, ISSUE_STATUSES)) return c.json({ error: ERR.badStatusBody(ISSUE_STATUSES) }, 400);
  if (has('dismissReason') && !isOneOf(body.dismissReason, DISMISS_REASONS)) {
    return c.json({ error: ERR.badEnum('dismissReason', DISMISS_REASONS) }, 400);
  }
  const severity = body.severity;
  if (has('severity') && severity !== null && !(Number.isInteger(severity) && (severity as number) >= 1 && (severity as number) <= 5)) {
    return c.json({ error: ERR.badSeverity }, 400);
  }
  // Contract: severity overrides are coordinator+ (plain staff only change status and assignment).
  if (has('severity') && user?.role === 'staff') return c.json({ error: ERR.severityCoordinatorOnly }, 403);
  if (has('assignedTo') && body.assignedTo !== null && !isOneOf(body.assignedTo, DEPARTMENT_IDS)) {
    return c.json({ error: ERR.badAssignedTo(DEPARTMENT_IDS) }, 400);
  }
  const status = has('status') ? (body.status as IssueStatus) : undefined;
  const dismissReason = has('dismissReason') ? (body.dismissReason as DismissReason) : undefined;
  if (dismissReason && (status ?? issue.status) !== 'dismissed') return c.json({ error: ERR.dismissReasonNeedsDismissed }, 400);

  const now = new Date().toISOString();
  const next: Issue = structuredClone(issue);
  const acts: IssueActivity[] = [];
  let statusChanged = false;
  let assignmentChanged = false;
  let severityChanged = false;
  let reasonChanged = false;

  // 1. Assignment. Assigning an open issue starts the work (open → in_progress).
  if (has('assignedTo')) {
    const to = body.assignedTo as DepartmentId | null;
    const from = next.assignedTo;
    if (to && to !== from) {
      next.assignedTo = to;
      next.assignedAt = now;
      acts.push(activity(user, now, 'assigned', { department: to, ...(from ? { fromDepartment: from } : {}) }));
      if (next.status === 'open') {
        moveStatus(next, 'in_progress', user, now);
        statusChanged = true;
      }
      assignmentChanged = true;
    } else if (to === null && from) {
      delete next.assignedTo;
      delete next.assignedAt;
      acts.push(activity(user, now, 'unassigned', { department: from }));
      assignmentChanged = true;
    }
  }

  // 2. Status (same status again = no-op: no history entry, no notification).
  if (status && status !== next.status) {
    moveStatus(next, status, user, now);
    if (status === 'dismissed' && dismissReason) next.dismissReason = dismissReason;
    acts.push(activity(user, now, STATUS_ACTIVITY[status], status === 'dismissed' && dismissReason ? { dismissReason } : {}));
    statusChanged = true;
  } else if (dismissReason && next.status === 'dismissed' && next.dismissReason !== dismissReason) {
    next.dismissReason = dismissReason; // correcting the reason of an already dismissed issue
    reasonChanged = true;
  }

  // 3. Severity override; the AI's value is kept in aiSeverity, null goes back to it.
  if (has('severity')) {
    const before = next.severity;
    if (severity === null) {
      if (next.aiSeverity !== undefined) next.severity = next.aiSeverity;
      delete next.aiSeverity;
    } else {
      if (next.aiSeverity === undefined) next.aiSeverity = next.severity;
      next.severity = severity as Severity;
      if (next.severity === next.aiSeverity) delete next.aiSeverity;
    }
    if (next.severity !== before) {
      acts.push(activity(user, now, 'severity_changed', { severityFrom: before, severityTo: next.severity }));
      severityChanged = true;
    }
  }

  if (!statusChanged && !assignmentChanged && !severityChanged && !reasonChanged) return c.json(withFreshPriority(issue));
  next.updatedAt = now;
  if (acts.length) next.activity = [...(next.activity ?? []), ...acts];
  const change: IssueChange = statusChanged || reasonChanged ? 'status' : assignmentChanged ? 'assignment' : 'severity';
  return c.json(await saveAndPublish(next, change, statusChanged));
}));

/**
 * POST /api/issues/:id/department-action { action, note? } → Issue. Department accounts only, on
 * issues assigned to their department: resolve, or send it back (other_department / cannot_repair).
 */
issues.post('/:id/department-action', requireRole('staff'), (c) => store.withDedupeLock(async () => {
  const user = c.get('user');
  if (!isDepartmentAccount(user)) return c.json({ error: ERR.departmentAccountRequired }, 403);
  const issue = await store.getIssue(c.req.param('id'));
  if (!issue) return c.json({ error: ERR.issueNotFound }, 404);
  const raw = await c.req.json().catch(() => null);
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (!isOneOf(body.action, DEPARTMENT_ACTIONS)) return c.json({ error: ERR.badEnum('action', DEPARTMENT_ACTIONS) }, 400);
  const action: DepartmentAction = body.action;
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';
  if (action === 'cannot_repair' && !note) return c.json({ error: ERR.noteRequired }, 400);
  if (issue.assignedTo !== user.department) return c.json({ error: ERR.notYourDepartment }, 409);
  // A closed issue is the coordinators' decision: a department cannot reopen or re-resolve it.
  if (issue.status === 'resolved' || issue.status === 'dismissed') {
    if (action === 'resolve' && issue.status === 'resolved') return c.json(withFreshPriority(issue)); // retry / double click
    return c.json({ error: ERR.issueClosedForDepartment }, 409);
  }

  const now = new Date().toISOString();
  const next: Issue = structuredClone(issue);
  let statusChanged = false;

  if (action === 'resolve') {
    if (next.status === 'resolved') return c.json(withFreshPriority(issue)); // retry / double click
    moveStatus(next, 'resolved', user, now);
    statusChanged = true;
    next.activity = [...(next.activity ?? []), activity(user, now, 'resolved', note ? { note } : {})];
  } else {
    // Sent back to the coordinators: unassigned and open again, with the reason kept on the issue.
    delete next.assignedTo;
    delete next.assignedAt;
    if (next.status !== 'open') {
      moveStatus(next, 'open', user, now);
      statusChanged = true;
    }
    delete next.resolvedAt;
    next.returned = { department: user.department, reason: action, ...(note ? { note } : {}), at: now };
    next.activity = [...(next.activity ?? []), activity(user, now, action, { department: user.department, ...(note ? { note } : {}) })];
  }
  next.updatedAt = now;
  const fresh = await saveAndPublish(next, statusChanged ? 'status' : 'assignment', statusChanged);
  if (!statusChanged) publish({ type: 'stats.updated', stats: await computeStats() });
  return c.json(fresh);
}));
