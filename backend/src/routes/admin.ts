import { randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { hashPassword, isValidEmail, normalizeEmail, PASSWORD_MIN, publicUser, requireRole, type AuthVars } from '../auth.ts';
import { store } from '../store.ts';
import { USER_ROLES, type UserRole } from '../types.ts';

/** Staff management. Admin only: staff accounts are created here, never by self sign-up. */
export const admin = new Hono<AuthVars>();
admin.use('*', requireRole('admin'));

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const isRole = (r: unknown): r is UserRole => (USER_ROLES as readonly unknown[]).includes(r);

/** GET /api/admin/users?role=staff → { users: User[] } */
admin.get('/users', (c) => {
  const role = c.req.query('role');
  const users = store
    .listUsers()
    .filter((u) => !role || u.role === role)
    .map(publicUser)
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
  return c.json({ users });
});

/** POST /api/admin/users { email, password, displayName, role } → { user } */
admin.post('/users', async (c) => {
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const email = normalizeEmail(str(body.email));
  const role = body.role ?? 'staff';
  if (!isValidEmail(email)) return c.json({ error: 'Enter a valid email address.' }, 400);
  if (str(body.password).length < PASSWORD_MIN) return c.json({ error: `Password must be at least ${PASSWORD_MIN} characters.` }, 400);
  if (!isRole(role)) return c.json({ error: `role must be one of ${USER_ROLES.join(', ')}` }, 400);
  if (store.getUserByEmail(email)) return c.json({ error: 'An account with this email already exists.' }, 409);
  const user = {
    id: `usr_${randomBytes(5).toString('hex')}`,
    email,
    displayName: str(body.displayName).trim().slice(0, 40) || email.split('@')[0]!,
    role,
    passwordHash: await hashPassword(str(body.password)),
    createdAt: new Date().toISOString(),
  };
  store.addUser(user);
  return c.json({ user: publicUser(user) }, 201);
});

/** PATCH /api/admin/users/:id { role?, displayName? } → { user }. A role change logs the user out. */
admin.patch('/users/:id', async (c) => {
  const target = store.getUser(c.req.param('id'));
  if (!target) return c.json({ error: 'User not found' }, 404);
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const next = { ...target };
  if (body.role !== undefined) {
    if (!isRole(body.role)) return c.json({ error: `role must be one of ${USER_ROLES.join(', ')}` }, 400);
    if (target.id === c.get('user')?.id && body.role !== 'admin') {
      return c.json({ error: 'You cannot remove your own admin role.' }, 400);
    }
    next.role = body.role;
  }
  if (body.displayName !== undefined) next.displayName = str(body.displayName).trim().slice(0, 40) || next.displayName;
  store.updateUser(next);
  if (next.role !== target.role) store.deleteSessionsForUser(target.id);
  return c.json({ user: publicUser(next) });
});
