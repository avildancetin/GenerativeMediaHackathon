import { getConnInfo } from '@hono/node-server/conninfo';
import { randomBytes } from 'node:crypto';
import { ERR } from '../tr.ts';
import { Hono } from 'hono';
import {
  clearLoginFailures,
  createSession,
  hashPassword,
  loginBlocked,
  normalizeEmail,
  PASSWORD_MIN,
  publicUser,
  recordLoginFailure,
  requireRole,
  revokeToken,
  verifyPassword,
  type AuthVars,
} from '../auth.ts';
import { checkCode, issueCode, normalizePhone, RESEND_SEC, sendCode } from '../phone.ts';
import { store } from '../store.ts';
import type { PhoneStartResponse } from '../types.ts';

export const auth = new Hono<AuthVars>();

type Body = Record<string, unknown>;
const readBody = async (c: { req: { json: () => Promise<unknown> } }): Promise<Body> =>
  ((await c.req.json().catch(() => null)) as Body | null) ?? {};
const str = (v: unknown) => (typeof v === 'string' ? v : '');

// Citizens: phone number + SMS code only. Staff and admins: email + password (/login below).

/** POST /api/auth/phone/start { phone } → PhoneStartResponse. Sends (in dev mode: returns) a code. */
auth.post('/phone/start', async (c) => {
  const body = await readBody(c);
  const phone = normalizePhone(str(body.phone));
  if (!phone) return c.json({ error: ERR.badPhone }, 400);
  // Staff numbers are not stored, but never let a phone login take over a staff/admin account.
  const existing = await store.getUserByPhone(phone);
  if (existing && existing.role !== 'citizen') return c.json({ error: ERR.staffUseEmail }, 403);

  const issued = issueCode(phone);
  if (!issued.ok) {
    return issued.reason === 'too_soon'
      ? c.json({ error: ERR.codeTooSoon(issued.waitSec) }, 429)
      : c.json({ error: ERR.codeHourlyLimit }, 429);
  }
  const { devCode } = await sendCode(phone, issued.code);
  const res: PhoneStartResponse = { ok: true, resendInSec: RESEND_SEC, ...(devCode ? { devCode } : {}) };
  return c.json(res);
});

/**
 * POST /api/auth/phone/verify { phone, code } → AuthResponse.
 * App flow: number → code → name → in. A new citizen is created with an empty name and gets
 * needsName: true; the app then sends the (required) name with PATCH /api/auth/me. Until then,
 * reports and confirmations with that token are refused. (An app that already collected the name
 * may still send displayName here; it is used, which keeps older app builds working.)
 */
auth.post('/phone/verify', async (c) => {
  const body = await readBody(c);
  const phone = normalizePhone(str(body.phone));
  if (!phone) return c.json({ error: ERR.badPhone }, 400);
  const displayName = str(body.displayName).trim().slice(0, 40);

  const result = checkCode(phone, str(body.code));
  if (result === 'expired') return c.json({ error: ERR.codeExpired }, 401);
  if (result === 'too_many') return c.json({ error: ERR.codeTooManyTries }, 429);
  if (result === 'wrong') return c.json({ error: ERR.codeWrong }, 401);

  let user = await store.getUserByPhone(phone);
  if (user && user.role !== 'citizen') return c.json({ error: ERR.staffUseEmail }, 403);
  if (!user) {
    user = {
      id: `usr_${randomBytes(5).toString('hex')}`,
      email: '',
      phone,
      displayName: displayName.length >= 2 ? displayName : '',
      role: 'citizen',
      passwordHash: null,
      createdAt: new Date().toISOString(),
    };
    await store.addUser(user);
    return c.json(await createSession(user), 201);
  }
  if (displayName.length >= 2 && displayName !== user.displayName) {
    user = { ...user, displayName };
    await store.updateUser(user);
  }
  return c.json(await createSession(user));
});

/** POST /api/auth/login { email, password } → AuthResponse. Staff and admins only. */
auth.post('/login', async (c) => {
  const body = await readBody(c);
  const email = normalizeEmail(str(body.email));
  const password = str(body.password);
  // The socket address, not X-Forwarded-For: that header is client-controlled and would let anyone
  // dodge the brute-force brake by sending a new value per try.
  let ip = 'local';
  try {
    ip = getConnInfo(c).remote.address ?? 'local';
  } catch {
    /* in-process requests (smoke) have no socket */
  }
  const key = `${email}|${ip}`;
  if (loginBlocked(key)) return c.json({ error: ERR.tooManyAttempts }, 429);

  const user = await store.getUserByEmail(email);
  // Same message for unknown email and wrong password, so emails cannot be probed. Citizens have
  // no email/password, so they can never pass here; their app uses /phone/start.
  if (!user || user.role === 'citizen' || !(await verifyPassword(password, user.passwordHash))) {
    recordLoginFailure(key);
    return c.json({ error: ERR.wrongCredentials }, 401);
  }
  clearLoginFailures(key);
  return c.json(await createSession(user));
});

/** POST /api/auth/logout → { ok: true }. Revokes the token that made the call. */
auth.post('/logout', async (c) => {
  const token = c.get('token');
  if (token) await revokeToken(token);
  return c.json({ ok: true });
});

/** GET /api/auth/me → { user }. */
auth.get('/me', requireRole('citizen', 'staff', 'coordinator', 'admin'), (c) => {
  const user = c.get('user');
  // null only with DISABLE_STAFF_AUTH and no token: there is no "me" then.
  return user ? c.json({ user: publicUser(user) }) : c.json({ error: ERR.loginRequired }, 401);
});

/** PATCH /api/auth/me { displayName?, currentPassword?, newPassword? } → { user }. */
auth.patch('/me', requireRole('citizen', 'staff', 'coordinator', 'admin'), async (c) => {
  const body = await readBody(c);
  const user = { ...c.get('user')! };
  if (body.displayName !== undefined) {
    const name = str(body.displayName).trim().slice(0, 40);
    if (name.length < 2) return c.json({ error: ERR.emptyDisplayName }, 400);
    user.displayName = name;
  }
  if (body.newPassword !== undefined) {
    if (!user.passwordHash) return c.json({ error: ERR.noPasswordForPhoneAccount }, 400);
    if (!(await verifyPassword(str(body.currentPassword), user.passwordHash))) {
      return c.json({ error: ERR.wrongCurrentPassword }, 401);
    }
    if (str(body.newPassword).length < PASSWORD_MIN) {
      return c.json({ error: ERR.passwordTooShort(PASSWORD_MIN) }, 400);
    }
    user.passwordHash = await hashPassword(str(body.newPassword));
    // Log out every other device; the caller gets a fresh token.
    await store.updateUser(user);
    await store.deleteSessionsForUser(user.id);
    return c.json(await createSession(user)); // AuthResponse: new token + user
  }
  await store.updateUser(user);
  return c.json({ user: publicUser(user) });
});
