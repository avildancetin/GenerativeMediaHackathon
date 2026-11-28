import { randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { hashPassword, isValidEmail, normalizeEmail, PASSWORD_MIN, publicUser, requireRole, type AuthVars } from '../auth.ts';
import { store, type StoredUser } from '../store.ts';
import { ERR } from '../tr.ts';
import { DEPARTMENT_IDS, type DepartmentId, type UserRole } from '../types.ts';

/**
 * Dashboard account management (contract "Accounts"). Three levels:
 *   admin (exactly one, the software owner) → manages coordinators and staff
 *   coordinator ("Koordinatör", many)        → manages staff
 *   staff ("Personel", many)                 → manages nobody
 * Nobody can create an admin or promote to admin; citizens come only from phone login.
 */
export const admin = new Hono<AuthVars>();
admin.use('*', requireRole('admin', 'coordinator'));

const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** The roles an actor may create, see, assign, rename and reset. The single source of the rule. */
function manageableRoles(actor: StoredUser): readonly UserRole[] {
  if (actor.role === 'admin') return ['coordinator', 'staff'];
  if (actor.role === 'coordinator') return ['staff'];
  return [];
}
const isDepartmentId = (v: unknown): v is DepartmentId => typeof v === 'string' && (DEPARTMENT_IDS as readonly string[]).includes(v);
const canManage = (actor: StoredUser, target: StoredUser) => manageableRoles(actor).includes(target.role);

/** GET /api/admin/users?role= → { users }. Admin: all dashboard accounts; coordinator: staff only. */
admin.get('/users', async (c) => {
  const actor = c.get('user')!;
  const role = c.req.query('role');
  const visible: readonly UserRole[] = actor.role === 'admin' ? ['admin', 'coordinator', 'staff'] : ['staff'];
  const users = (await store.listUsers())
    .filter((u) => visible.includes(u.role))
    .filter((u) => !role || u.role === role)
    .map(publicUser)
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
  return c.json({ users });
});

/** POST /api/admin/users { email, password, displayName, role, department? } → { user } (201). department: staff only. */
admin.post('/users', async (c) => {
  const actor = c.get('user')!;
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const email = normalizeEmail(str(body.email));
  const role = (body.role ?? 'staff') as UserRole;
  if (!isValidEmail(email)) return c.json({ error: ERR.invalidEmail }, 400);
  if (str(body.password).length < PASSWORD_MIN) return c.json({ error: ERR.passwordTooShort(PASSWORD_MIN) }, 400);
  if (role === 'admin') return c.json({ error: ERR.singleAdmin }, 400);
  if (role === 'citizen') return c.json({ error: ERR.citizenRoleNotAllowed }, 400);
  if (!manageableRoles(actor).includes(role)) return c.json({ error: ERR.roleNotYours(manageableRoles(actor)) }, 403);
  const department = body.department ?? undefined;
  if (department !== undefined) {
    if (!isDepartmentId(department)) return c.json({ error: ERR.badDepartment(DEPARTMENT_IDS) }, 400);
    if (role !== 'staff') return c.json({ error: ERR.departmentOnlyForStaff }, 400);
  }
  if (await store.getUserByEmail(email)) return c.json({ error: ERR.emailTaken }, 409);
  const user: StoredUser = {
    id: `usr_${randomBytes(5).toString('hex')}`,
    email,
    displayName: str(body.displayName).trim().slice(0, 40) || email.split('@')[0]!,
    role,
    passwordHash: await hashPassword(str(body.password)),
    createdAt: new Date().toISOString(),
    ...(department ? { department } : {}),
  };
  await store.addUser(user);
  return c.json({ user: publicUser(user) }, 201);
});

/**
 * PATCH /api/admin/users/:id { role?, displayName?, department? } → { user }.
 * department: DepartmentId (staff only) or null (plain staff). A role or department change logs the user out.
 */
admin.patch('/users/:id', async (c) => {
  const actor = c.get('user')!;
  const target = await store.getUser(c.req.param('id'));
  if (!target) return c.json({ error: ERR.userNotFound }, 404);
  if (!canManage(actor, target)) return c.json({ error: ERR.notYourAccount }, 403);
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const next = { ...target };
  if (body.role !== undefined && body.role !== target.role) {
    if (body.role === 'admin') return c.json({ error: ERR.singleAdmin }, 400);
    // Only roles the actor manages: admin moves people between coordinator and staff; a
    // coordinator cannot change roles at all (they only manage staff).
    if (actor.role !== 'admin' || !manageableRoles(actor).includes(body.role as UserRole)) {
      return c.json({ error: ERR.roleNotYours(actor.role === 'admin' ? manageableRoles(actor) : []) }, 403);
    }
    next.role = body.role as UserRole;
  }
  if (body.displayName !== undefined) {
    const name = str(body.displayName).trim().slice(0, 40);
    if (name.length < 2) return c.json({ error: ERR.emptyDisplayName }, 400);
    next.displayName = name;
  }
  if (body.department !== undefined) {
    if (body.department === null) delete next.department;
    else if (!isDepartmentId(body.department)) return c.json({ error: ERR.badDepartment(DEPARTMENT_IDS) }, 400);
    else if (next.role !== 'staff') return c.json({ error: ERR.departmentOnlyForStaff }, 400);
    else next.department = body.department;
  }
  if (next.role !== 'staff') delete next.department; // a coordinator is never a department account
  await store.updateUser(next);
  if (next.role !== target.role || next.department !== target.department) await store.deleteSessionsForUser(target.id);
  return c.json({ user: publicUser(next) });
});

/**
 * POST /api/admin/users/:id/password { newPassword } → { ok: true }.
 * Admin: any coordinator or staff; coordinator: staff. The account is logged out everywhere.
 */
admin.post('/users/:id/password', async (c) => {
  const actor = c.get('user')!;
  const target = await store.getUser(c.req.param('id'));
  if (!target) return c.json({ error: ERR.userNotFound }, 404);
  if (!canManage(actor, target)) return c.json({ error: ERR.notYourAccount }, 403);
  const body = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const newPassword = str(body.newPassword);
  if (newPassword.length < PASSWORD_MIN) return c.json({ error: ERR.passwordTooShort(PASSWORD_MIN) }, 400);
  await store.updateUser({ ...target, passwordHash: await hashPassword(newPassword) });
  await store.deleteSessionsForUser(target.id);
  return c.json({ ok: true });
});
