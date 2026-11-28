// Session for the console.
// - Backend up: a real login (POST /api/auth/login, dashboard accounts only, contract "Accounts").
//   The backend returns a bearer token that api/client.ts keeps and sends on every request. The
//   account's role decides the view: admin and Koordinatör see everything and route issues
//   (Role 'admin'); a staff account works in one unit (Role 'department').
// - Fixture mode (no backend): the demo accounts below sign in locally with DEMO_PASSWORD.
// The password is never stored.
import { backendAvailable, currentUser, login, logout, session as apiSession } from '../api/client';
import type { User, UserRole } from '../types/contract';
import type { DepartmentId, Role } from '../types/proposed';

export interface Session {
  email: string;
  name: string;
  role: Role;
  signedInAt: string;
  /** 'api' = real backend login (a token exists); 'demo' = fixture mode. */
  mode: 'api' | 'demo';
  /** The backend account role (api mode), for the profile label. */
  accountRole?: UserRole;
}

export interface Account {
  email: string;
  name: string;
  role: Role;
}

/**
 * Demo password: the backend's `npm run seed` accounts use it, and fixture mode accepts it for the
 * same accounts, so the login picker works with and without the backend.
 */
export const DEMO_PASSWORD = 'demo12345';

const dept = (email: string, name: string, department: DepartmentId): Account => ({ email, name, role: { kind: 'department', department } });

/** Same emails as the backend seed (backend/scripts/seed.ts). */
export const ACCOUNTS: Account[] = [
  { email: 'koordinator@demo.city', name: 'Demo Koordinatör', role: { kind: 'admin' } },
  dept('iski@demo.city', 'İSKİ Personeli (demo)', 'iski'),
  dept('staff@demo.city', 'Fen İşleri Personeli (demo)', 'fen_isleri'),
  dept('destek@demo.city', 'Destek Hizmetleri Personeli (demo)', 'destek_hizmetleri'),
  dept('trafik@demo.city', 'Trafik Personeli (demo)', 'trafik'),
  dept('park@demo.city', 'Park ve Bahçeler Personeli (demo)', 'park_bahce'),
  dept('temizlik@demo.city', 'Temizlik İşleri Personeli (demo)', 'temizlik'),
];

const KEY = 'civiclens.session';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function storages(): Storage[] {
  const list: Storage[] = [];
  try {
    list.push(window.localStorage);
  } catch {
    /* storage blocked */
  }
  try {
    list.push(window.sessionStorage);
  } catch {
    /* storage blocked */
  }
  return list;
}

export function loadSession(): Session | null {
  for (const s of storages()) {
    try {
      const raw = s.getItem(KEY);
      if (!raw) continue;
      const session = JSON.parse(raw) as Session;
      // Sessions from before roles existed must sign in again; a real login needs its token.
      if (!session.role || !session.mode) continue;
      if (session.mode === 'api' && !apiSession.token) continue;
      if (session.mode === 'demo' && !ACCOUNTS.some((a) => a.email === session.email)) continue;
      return session;
    } catch {
      /* ignore corrupt or blocked storage */
    }
  }
  return null;
}

function save(session: Session, remember: boolean) {
  try {
    (remember ? window.localStorage : window.sessionStorage).setItem(KEY, JSON.stringify(session));
  } catch {
    /* storage blocked: the session just will not survive a reload */
  }
}

/** Backend account → console view. A staff account without a unit cannot use the console. */
function roleOf(user: User): Role {
  if (user.role === 'admin' || user.role === 'coordinator') return { kind: 'admin' };
  if (user.role === 'staff' && user.directorate) return { kind: 'department', department: user.directorate };
  throw new Error('Bu hesaba bir birim atanmamış. Yöneticinize başvurun.');
}

export async function signIn(email: string, password: string, remember: boolean): Promise<Session> {
  const trimmed = email.trim().toLocaleLowerCase('tr');
  if (!EMAIL_PATTERN.test(trimmed)) throw new Error('Geçerli bir e-posta adresi girin.');
  if (!password) throw new Error('Şifrenizi girin.');

  if (await backendAvailable()) {
    // Real login. Errors (wrong password, citizen account, too many attempts) come from the backend
    // in Turkish and are shown as they are.
    const user = await login(trimmed, password, remember);
    let role: Role;
    try {
      role = roleOf(user);
    } catch (e) {
      await logout();
      throw e;
    }
    const session: Session = { email: user.email, name: user.displayName, role, signedInAt: new Date().toISOString(), mode: 'api', accountRole: user.role };
    save(session, remember);
    return session;
  }

  await new Promise((r) => setTimeout(r, 450)); // demo: feels like a request; keeps the loading state visible
  const account = ACCOUNTS.find((a) => a.email === trimmed);
  if (!account) throw new Error('Bu e-posta ile kayıtlı bir hesap yok.');
  if (password !== DEMO_PASSWORD) throw new Error('Şifre hatalı.');
  const session: Session = { email: account.email, name: account.name, role: account.role, signedInAt: new Date().toISOString(), mode: 'demo' };
  save(session, remember);
  return session;
}

/** Signs out locally and, for a real login, revokes the token on the backend. */
export async function signOut(): Promise<void> {
  for (const s of storages()) {
    try {
      s.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
  await logout().catch(() => undefined); // revokes the token if there is one, always clears it
}

/** A stored real-login session is still valid only if the backend still accepts its token. */
export async function validateSession(session: Session): Promise<boolean> {
  if (session.mode !== 'api') return true;
  try {
    const user = await currentUser();
    if (!user) return false;
    // Role or unit changed by the admin (the backend logs the account out then, but be safe).
    const role = roleOf(user);
    return role.kind === session.role.kind && (role.kind === 'admin' || (session.role.kind === 'department' && role.department === session.role.department));
  } catch {
    return true; // backend unreachable right now: keep the session, the next request decides
  }
}

export function initials(name: string): string {
  const parts = name.split(' ').filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toLocaleUpperCase('tr') || '?';
}

export const isAdmin = (s: Session) => s.role.kind === 'admin';
export const departmentOf = (s: Session): DepartmentId | null => (s.role.kind === 'department' ? s.role.department : null);
