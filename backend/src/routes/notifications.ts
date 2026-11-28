import { Hono } from 'hono';
import { requireRole, type AuthVars } from '../auth.ts';
import { store, type StoredUser } from '../store.ts';
import type { NotificationAudience } from '../types.ts';

/**
 * Notifications for the Koordinatör desk and the units. The audience comes from the token:
 * coordinators and the admin share the 'admin' desk; staff get their unit's notifications.
 */
export const notifications = new Hono<AuthVars>();
notifications.use('*', requireRole('staff', 'coordinator', 'admin'));

const audienceOf = (u: StoredUser): NotificationAudience | null => (u.role === 'staff' ? (u.directorate ?? null) : 'admin');

/** GET /api/notifications → { notifications: Notification[] } newest first (max 100). */
notifications.get('/', async (c) => {
  const audience = audienceOf(c.get('user')!);
  return c.json({ notifications: audience ? await store.listNotifications(audience) : [] });
});

/** POST /api/notifications/read { ids? } → { ok: true }. Without ids: everything read. */
notifications.post('/read', async (c) => {
  const audience = audienceOf(c.get('user')!);
  const body = (await c.req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === 'string') : undefined;
  if (audience) await store.markNotificationsRead(audience, ids);
  return c.json({ ok: true });
});
