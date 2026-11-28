import { randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { hashPassword, isValidEmail, normalizeEmail, PASSWORD_MIN, publicUser, requireRole, type AuthVars } from '../auth.ts';
import { store, type StoredUser } from '../store.ts';
import { ERR } from '../tr.ts';
import { DIRECTORATE_IDS, USER_ROLES, type DirectorateId, type UserRole } from '../types.ts';

/**
 * Account management (contract "Accounts"). Admin only: the one admin (the software owner) can do
 * everything with every account except their own role and existence. Koordinatör accounts route
 * issues, staff accounts work in one unit (directorate); neither manages accounts.
 * Nobody can create a second admin or promote anyone to admin.
 */
export const admin = new Hono<AuthVars>();
admin.use('*', requireRole('admin'));

const str = (v: unknown) => (typeof v === 'string' ? v : '');
/** Roles the admin can give: dashboard accounts below the admin. */
const ASSIGNABLE: readonly UserRole[] = ['coordinator', 'staff'];
const isDirectorate = (v: unknown): v is DirectorateId => typeof v === 'string' && (DIRECTORATE_IDS as readonly string[]).includes(v);

/** GET /api/admin/users?role=&directorate= → { users }. Every account, citizens included. */
admin.get('/users', async (c) => {
  const { role, directorate } = c.req.query();
  if (role && !(USER_ROLES as readonly string[]).includes(role)) return c.json({ error: ERR.badEnum('role', USER_ROLES) }, 400);
  if (directorate && !isDirectorate(directorate)) return c.json({ error: ERR.badDirectorate(DIRECTORATE_IDS) }, 400);
  const users = (await store.listUsers())
    .filter((u) => !role || u.role === role)
    .filter((u) => !directorate || u.directorate === directorate)
    .map(publicUser)
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
  return c.json({ users });
});

/** POST /api/admin/users { email, password, displayName, role, directorate? } → { user } (201). */
admin.post('/users', async (c) => {
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const email = normalizeEmail(str(body.email));
  const role = (body.role ?? 'staff') as UserRole;
  if (!isValidEmail(email)) return c.json({ error: ERR.invalidEmail }, 400);
  if (str(body.password).length < PASSWORD_MIN) return c.json({ error: ERR.passwordTooShort(PASSWORD_MIN) }, 400);
  if (role === 'admin') return c.json({ error: ERR.singleAdmin }, 400);
  if (!ASSIGNABLE.includes(role)) return c.json({ error: ERR.citizenRoleNotAllowed }, 400);
  if (role === 'staff' && !isDirectorate(body.directorate)) return c.json({ error: ERR.staffNeedsDirectorate }, 400);
  if (await store.getUserByEmail(email)) return c.json({ error: ERR.emailTaken }, 409);
  const user: StoredUser = {
    id: `usr_${randomBytes(5).toString('hex')}`,
    email,
    displayName: str(body.displayName).trim().slice(0, 40) || email.split('@')[0]!,
    role,
    ...(role === 'staff' ? { directorate: body.directorate as DirectorateId } : {}),
    passwordHash: await hashPassword(str(body.password)),
    createdAt: new Date().toISOString(),
  };
  await store.addUser(user);
  return c.json({ user: publicUser(user) }, 201);
});

/**
 * PATCH /api/admin/users/:id { displayName?, role?, directorate? } → { user }.
 * Role: coordinator ↔ staff only (moving to staff needs a directorate; coordinators have none).
 * A role or directorate change logs the account out, so its dashboard reloads with the new rights.
 */
admin.patch('/users/:id', async (c) => {
  const me = c.get('user')!;
  const target = await store.getUser(c.req.param('id'));
  if (!target) return c.json({ error: ERR.userNotFound }, 404);
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const next: StoredUser = { ...target };

  if (body.displayName !== undefined) {
    const name = str(body.displayName).trim().slice(0, 40);
    if (name.length < 2) return c.json({ error: ERR.emptyDisplayName }, 400);
    next.displayName = name;
  }
  if (body.role !== undefined && body.role !== target.role) {
    if (target.id === me.id) return c.json({ error: ERR.cannotEditSelf }, 403);
    if (body.role === 'admin') return c.json({ error: ERR.singleAdmin }, 400);
    if (target.role === 'citizen') return c.json({ error: ERR.citizenRoleChange }, 400);
    if (!ASSIGNABLE.includes(body.role as UserRole)) return c.json({ error: ERR.roleNotYours(ASSIGNABLE) }, 400);
    next.role = body.role as UserRole;
  }
  if (body.directorate !== undefined) {
    if (!isDirectorate(body.directorate)) return c.json({ error: ERR.badDirectorate(DIRECTORATE_IDS) }, 400);
    next.directorate = body.directorate;
  }
  // Only staff have a unit.
  if (next.role === 'staff' && !next.directorate) return c.json({ error: ERR.staffNeedsDirectorate }, 400);
  if (next.role !== 'staff') delete next.directorate;

  await store.updateUser(next);
  if (next.role !== target.role || next.directorate !== target.directorate) await store.deleteSessionsForUser(target.id);
  return c.json({ user: publicUser(next) });
});

/**
 * POST /api/admin/users/:id/password { newPassword } → { ok: true }. Koordinatör and staff
 * accounts; the account is logged out everywhere. Citizens have no password.
 */
admin.post('/users/:id/password', async (c) => {
  const me = c.get('user')!;
  const target = await store.getUser(c.req.param('id'));
  if (!target) return c.json({ error: ERR.userNotFound }, 404);
  if (target.id === me.id || target.role === 'admin') return c.json({ error: ERR.cannotEditAdmin }, 403);
  if (target.role === 'citizen') return c.json({ error: ERR.citizenNoPassword }, 400);
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const newPassword = str(body.newPassword);
  if (newPassword.length < PASSWORD_MIN) return c.json({ error: ERR.passwordTooShort(PASSWORD_MIN) }, 400);
  await store.updateUser({ ...target, passwordHash: await hashPassword(newPassword) });
  await store.deleteSessionsForUser(target.id);
  return c.json({ ok: true });
});

/**
 * DELETE /api/admin/users/:id → { ok: true }. Any account except the admin's own. The account
 * and its sessions go; issues, reports and history keep the name they were saved with.
 */
admin.delete('/users/:id', async (c) => {
  const me = c.get('user')!;
  const target = await store.getUser(c.req.param('id'));
  if (!target) return c.json({ error: ERR.userNotFound }, 404);
  if (target.id === me.id || target.role === 'admin') return c.json({ error: ERR.cannotEditSelf }, 403);
  await store.deleteUser(target.id);
  return c.json({ ok: true });
});
