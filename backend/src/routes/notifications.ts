import { Hono } from 'hono';
import { isDepartmentAccount, requireRole, type AuthVars } from '../auth.ts';
import { store, type StoredUser } from '../store.ts';
import { ERR } from '../tr.ts';
import type { Notification, NotificationKind } from '../types.ts';

/**
 * Dashboard notifications (contract "Departments"). Nothing is stored per notification: they are
 * derived from `issue.activity`, so their ids (= activity ids) are stable; only read state is stored.
 *   department account (department D): `assigned` to D, `unassigned` from D (also moved to another one)
 *   everyone else: `resolved` / `other_department` / `cannot_repair` done by a department
 */
export const notifications = new Hono<AuthVars>();
notifications.use('*', requireRole('staff', 'coordinator', 'admin'));

const MAX = 100;
const FOR_COORDINATORS: readonly NotificationKind[] = ['resolved', 'other_department', 'cannot_repair'];

type Unread = Omit<Notification, 'read'>;

/** All notifications for `user`, newest first (read flag not applied yet). */
async function build(user: StoredUser | null): Promise<Unread[]> {
  const department = isDepartmentAccount(user) ? user.department : null;
  const out: Unread[] = [];
  for (const issue of await store.listIssues()) {
    for (const act of issue.activity ?? []) {
      const base = { createdAt: act.at, issueId: issue.id, issueTitle: issue.title, ...(act.note ? { note: act.note } : {}) };
      if (department) {
        if (act.kind === 'assigned' && act.department === department) out.push({ id: act.id, kind: 'assigned', department, ...base });
        else if (act.kind === 'unassigned' && act.department === department) out.push({ id: act.id, kind: 'unassigned', department, ...base });
        if (act.kind === 'assigned' && act.fromDepartment === department) {
          out.push({ id: `${act.id}:from`, kind: 'unassigned', department, ...base });
        }
      } else if ((FOR_COORDINATORS as readonly string[]).includes(act.kind) && act.actorDepartment) {
        out.push({ id: act.id, kind: act.kind as NotificationKind, department: act.actorDepartment, ...base });
      }
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

/** GET /api/notifications → { notifications } (newest first, at most 100). */
notifications.get('/', async (c) => {
  const user = c.get('user'); // null only when DISABLE_STAFF_AUTH=true
  const list = (await build(user)).slice(0, MAX);
  const read = new Set(user ? await store.listNotificationReads(user.id) : []);
  return c.json({ notifications: list.map((n): Notification => ({ ...n, read: read.has(n.id) })) });
});

/** POST /api/notifications/read { ids?: string[] } → { ok: true }. Without ids: all of the caller's. */
notifications.post('/read', async (c) => {
  const user = c.get('user');
  const body = ((await c.req.json().catch(() => null)) ?? {}) as { ids?: unknown };
  let ids: string[];
  if (body.ids === undefined || body.ids === null) {
    ids = (await build(user)).map((n) => n.id);
  } else {
    if (!Array.isArray(body.ids) || !body.ids.every((x) => typeof x === 'string')) return c.json({ error: ERR.badNotificationIds }, 400);
    ids = [...new Set(body.ids as string[])].slice(0, 1000);
  }
  if (user && ids.length) await store.addNotificationReads(user.id, ids);
  return c.json({ ok: true });
});
