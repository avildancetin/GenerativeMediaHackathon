import { randomBytes } from 'node:crypto';
import { ERR } from '../tr.ts';
import { Hono } from 'hono';
import {
  clearLoginFailures,
  createSession,
  hashPassword,
  isValidEmail,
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
import { store } from '../store.ts';

export const auth = new Hono<AuthVars>();

type Body = Record<string, unknown>;
const readBody = async (c: { req: { json: () => Promise<unknown> } }): Promise<Body> =>
  ((await c.req.json().catch(() => null)) as Body | null) ?? {};
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** POST /api/auth/register { email, password, displayName? } → AuthResponse. Always role "citizen". */
auth.post('/register', async (c) => {
  const body = await readBody(c);
  const email = normalizeEmail(str(body.email));
  const password = str(body.password);
  const displayName = str(body.displayName).trim().slice(0, 40) || email.split('@')[0]!;
  if (!isValidEmail(email)) return c.json({ error: ERR.invalidEmail }, 400);
  if (password.length < PASSWORD_MIN) return c.json({ error: ERR.passwordTooShort(PASSWORD_MIN) }, 400);
  if (await store.getUserByEmail(email)) return c.json({ error: ERR.emailTaken }, 409);

  const user = {
    id: `usr_${randomBytes(5).toString('hex')}`,
    email,
    displayName,
    role: 'citizen' as const,
    passwordHash: await hashPassword(password),
    createdAt: new Date().toISOString(),
  };
  await store.addUser(user);
  return c.json(await createSession(user), 201);
});

/** POST /api/auth/login { email, password } → AuthResponse (any role). */
auth.post('/login', async (c) => {
  const body = await readBody(c);
  const email = normalizeEmail(str(body.email));
  const password = str(body.password);
  const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  const key = `${email}|${ip}`;
  if (loginBlocked(key)) return c.json({ error: ERR.tooManyAttempts }, 429);

  const user = await store.getUserByEmail(email);
  // Same message for unknown email and wrong password, so emails cannot be probed.
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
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
auth.get('/me', requireRole('citizen', 'staff', 'admin'), (c) => c.json({ user: publicUser(c.get('user')!) }));

/** PATCH /api/auth/me { displayName?, currentPassword?, newPassword? } → { user }. */
auth.patch('/me', requireRole('citizen', 'staff', 'admin'), async (c) => {
  const body = await readBody(c);
  const user = { ...c.get('user')! };
  if (body.displayName !== undefined) {
    const name = str(body.displayName).trim().slice(0, 40);
    if (!name) return c.json({ error: ERR.emptyDisplayName }, 400);
    user.displayName = name;
  }
  if (body.newPassword !== undefined) {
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
