import { Hono } from 'hono';
import type { AuthVars } from '../auth.ts';
import { isExpoPushToken } from '../push.ts';
import { store } from '../store.ts';
import { ERR } from '../tr.ts';

export const push = new Hono<AuthVars>();

/**
 * POST /api/push/register { expoPushToken, reporterId? } → { ok: true, reporterId }
 * Logged in ⇒ the token belongs to the account (reporterId ignored), else to the device reporterId.
 * Call after login too: it moves the token from the device id to the account.
 */
push.post('/register', async (c) => {
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const token = typeof body.expoPushToken === 'string' ? body.expoPushToken.trim() : '';
  if (!isExpoPushToken(token)) return c.json({ error: ERR.badPushToken }, 400);
  const user = c.get('user');
  const reporterId = user?.id ?? (typeof body.reporterId === 'string' ? body.reporterId.trim().slice(0, 100) : '');
  if (!reporterId) return c.json({ error: ERR.reporterIdRequired }, 400);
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
