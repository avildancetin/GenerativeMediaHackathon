// Accounts: staff/admins log in with email + password, citizens by phone (src/phone.ts). Opaque bearer tokens. No third-party auth service, no JWT secret
// to manage: tokens are random, only their SHA-256 hash is stored, so a leaked db.json cannot be
// replayed as a session.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { ERR } from './tr.ts';
import { promisify } from 'node:util';
import type { Context, MiddlewareHandler } from 'hono';
import { config } from './config.ts';
import { store, type StoredUser } from './store.ts';
import type { AuthResponse, DepartmentId, User, UserRole } from './types.ts';

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const SESSION_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false; // phone accounts have no password
  const [algo, saltB64, hashB64] = stored.split('$');
  if (algo !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = await scryptAsync(password, Buffer.from(saltB64, 'base64'), expected.length);
  return timingSafeEqual(actual, expected);
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
export const PASSWORD_MIN = 8;

export const publicUser = (u: StoredUser): User => ({
  id: u.id,
  email: u.email,
  ...(u.phone ? { phone: u.phone } : {}),
  displayName: u.displayName,
  role: u.role,
  createdAt: u.createdAt,
  ...(u.role === 'staff' && u.department ? { department: u.department } : {}),
});

/** A department account ("birim hesabı"): a staff user with a department. Acts only via department-action. */
export const isDepartmentAccount = (u: StoredUser | null | undefined): u is StoredUser & { department: DepartmentId } =>
  !!u && u.role === 'staff' && !!u.department;

export async function createSession(user: StoredUser): Promise<AuthResponse> {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  const expiresAt = new Date(now + SESSION_DAYS * 86_400_000).toISOString();
  await store.addSession({ tokenHash: sha256(token), userId: user.id, createdAt: new Date(now).toISOString(), expiresAt });
  return { token, expiresAt, user: publicUser(user), ...(citizenNeedsName(user) ? { needsName: true as const } : {}) };
}

/**
 * Reporting, "Ben de gördüm" and push need a logged-in citizen (viewing is public). 401 without
 * login, 403 for staff/admin accounts (they use the dashboard), and with `needsName` also 403 until
 * the citizen has set a name. On success c.get('user') is the citizen.
 */
export function requireCitizen({ needsName }: { needsName: boolean }): MiddlewareHandler<AuthVars> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) return c.json({ error: ERR.loginToAct }, 401);
    if (user.role !== 'citizen') return c.json({ error: ERR.citizensOnly }, 403);
    if (needsName && citizenNeedsName(user)) return c.json({ error: ERR.nameRequired }, 403);
    await next();
  };
}

/** Citizens must give a name after the phone code (number → code → name → in). */
export const citizenNeedsName = (user: StoredUser | null | undefined) => !!user && user.role === 'citizen' && user.displayName.trim().length < 2;

export async function revokeToken(token: string) {
  await store.deleteSession(sha256(token));
}

function bearer(c: Context): string | null {
  const h = c.req.header('authorization') ?? '';
  const m = /^Bearer\s+(.+)$/i.exec(h.trim());
  return m ? m[1]!.trim() : null;
}

export async function userFromToken(token: string | null): Promise<StoredUser | null> {
  if (!token) return null;
  const session = await store.getSession(sha256(token));
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    await store.deleteSession(session.tokenHash);
    return null;
  }
  return (await store.getUser(session.userId)) ?? null;
}

export type AuthVars = { Variables: { user: StoredUser | null; token: string | null } };

/** Attaches c.var.user (or null) on every request; never rejects by itself. */
export const attachUser: MiddlewareHandler<AuthVars> = async (c, next) => {
  const token = bearer(c);
  c.set('token', token);
  c.set('user', await userFromToken(token));
  await next();
};

/** Rejects with 401 (no / bad token) or 403 (wrong role). */
export function requireRole(...roles: UserRole[]): MiddlewareHandler<AuthVars> {
  return async (c, next) => {
    // Escape hatch for frontend work before login screens exist. Never enable in the demo.
    if (config.auth.disableStaffAuth && roles.includes('staff')) return next();
    const user = c.get('user');
    if (!user) return c.json({ error: ERR.loginRequired }, 401);
    if (!roles.includes(user.role)) return c.json({ error: ERR.roleRequired(roles) }, 403);
    await next();
  };
}

// Simple in-memory brute-force brake: 10 failed logins per email+IP per 15 minutes.
const failures = new Map<string, { count: number; until: number }>();
const WINDOW_MS = 15 * 60_000;
export function loginBlocked(key: string): boolean {
  const f = failures.get(key);
  if (!f) return false;
  if (f.until < Date.now()) {
    failures.delete(key);
    return false;
  }
  return f.count >= 10;
}
export function recordLoginFailure(key: string) {
  const f = failures.get(key);
  if (!f || f.until < Date.now()) failures.set(key, { count: 1, until: Date.now() + WINDOW_MS });
  else f.count++;
}
export const clearLoginFailures = (key: string) => failures.delete(key);

/**
 * Creates THE admin (the software owner) from ADMIN_EMAIL / ADMIN_PASSWORD, but only when the
 * system has no admin yet: there is exactly one admin.
 */
export async function ensureBootstrapAdmin() {
  const { adminEmail, adminPassword } = config.auth;
  if (!adminEmail || !adminPassword) return;
  const email = normalizeEmail(adminEmail);
  const users = await store.listUsers();
  if (users.some((u) => u.role === 'admin')) return;
  if (users.some((u) => u.email === email)) {
    console.warn(`[auth] ADMIN_EMAIL ${email} belongs to a non-admin account; no admin created`);
    return;
  }
  await store.addUser({
    id: `usr_${randomBytes(5).toString('hex')}`,
    email,
    displayName: 'Admin',
    role: 'admin',
    passwordHash: await hashPassword(adminPassword),
    createdAt: new Date().toISOString(),
  });
  console.log(`[auth] created admin account ${email}`);
}
