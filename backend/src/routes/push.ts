import { Hono } from 'hono';
import { requireCitizen, type AuthVars } from '../auth.ts';
import { isExpoPushToken } from '../push.ts';
import { store } from '../store.ts';
import { ERR } from '../tr.ts';

export const push = new Hono<AuthVars>();

/**
 * POST /api/push/register { expoPushToken } → { ok: true, reporterId }. Citizen login required: only
 * citizens report, so only they get status notifications. The token belongs to the account.
 */
push.post('/register', requireCitizen({ needsName: false }), async (c) => {
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const token = typeof body.expoPushToken === 'string' ? body.expoPushToken.trim() : '';
  if (!isExpoPushToken(token)) return c.json({ error: ERR.badPushToken }, 400);
  const reporterId = c.get('user')!.id;
  await store.upsertPushToken({ expoPushToken: token, reporterId });
  return c.json({ ok: true, reporterId });
});

/** POST /api/push/unregister { expoPushToken } → { ok: true }. Call on logout or when notifications are turned off. */
push.post('/unregister', async (c) => {
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const token = typeof body.expoPushToken === 'string' ? body.expoPushToken.trim() : '';
  if (!isExpoPushToken(token)) return c.json({ error: ERR.badPushToken }, 400);
  await store.deletePushToken(token);
  return c.json({ ok: true });
});
