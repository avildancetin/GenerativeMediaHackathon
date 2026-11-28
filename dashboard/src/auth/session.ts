// Sign-in, picked by whether the backend answers (api/client.ts detectDataMode):
// - Backend up: POST /api/auth/login → bearer token (docs/API_CONTRACT.md "Accounts").
// - Backend down (fixture mode): the in-memory demo accounts in fixtures/accounts.ts.
// Either way the account's role decides the view: a staff account with a `department` gets that
// department's worklist; everyone else gets the coordinator console, and the admin (Yönetici)
// also gets account management. The password is never stored.

import { apiLogin, apiLogout, detectDataMode, setAuthToken } from '../api/client';
import { checkLogin } from '../fixtures/accounts';
import type { User, UserRole } from '../types/contract';
import type { DepartmentId, Role } from '../types/proposed';

export interface Session {
  email: string;
  name: string;
  role: Role;
  userRole: UserRole;
  signedInAt: string;
  /** Backend sessions only. */
  token?: string;
}

/** Accounts created by the backend's `npm run seed` (docs/API_CONTRACT.md), for one-click fill. */
export const BACKEND_DEMO_PASSWORD = 'demo12345';
/**
 * The admin's password is not a demo value (it comes from backend/.env), so it is never in the
 * code: put it in dashboard/.env.local (gitignored) as VITE_DEMO_ADMIN_PASSWORD for one-click
 * login on a demo machine. Without it the button only fills the email.
 */
const ADMIN_PASSWORD: string = import.meta.env.VITE_DEMO_ADMIN_PASSWORD ?? '';
export const BACKEND_DEMO_ACCOUNTS: { email: string; label: string; password?: string }[] = [
  { email: 'admin@demo.city', label: 'Yönetici', password: ADMIN_PASSWORD },
  { email: 'koordinator@demo.city', label: 'Koordinatör' },
  { email: 'iski@demo.city', label: 'İSKİ' },
  { email: 'fen@demo.city', label: 'Fen İşleri' },
  { email: 'destek@demo.city', label: 'Destek Hiz.' },
  { email: 'trafik@demo.city', label: 'Trafik' },
  { email: 'park@demo.city', label: 'Park Bahçe' },
  { email: 'temizlik@demo.city', label: 'Temizlik' },
];

const KEY = 'civiclens.session.v2';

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

const roleOf = (user: User): Role =>
  user.role === 'staff' && user.department ? { kind: 'department', department: user.department } : { kind: 'admin' };

function toSession(user: User, token?: string): Session {
  return {
    email: user.email,
    name: user.displayName,
    role: roleOf(user),
    userRole: user.role,
    signedInAt: new Date().toISOString(),
    ...(token ? { token } : {}),
  };
}

export function loadSession(): Session | null {
  for (const s of storages()) {
    try {
      const raw = s.getItem(KEY);
      if (!raw) continue;
      const session = JSON.parse(raw) as Session;
      if (!session.role || !session.userRole) continue;
      if (session.token) setAuthToken(session.token);
      return session;
    } catch {
      /* ignore corrupt or blocked storage */
    }
  }
  return null;
}

export async function signIn(email: string, password: string, remember: boolean): Promise<Session> {
  const trimmed = email.trim().toLocaleLowerCase('tr');
  if (!EMAIL_PATTERN.test(trimmed)) throw new Error('Geçerli bir e-posta adresi girin.');
  if (!password) throw new Error('Şifrenizi girin.');

  let session: Session;
  const { mode } = await detectDataMode().catch(() => ({ mode: 'api' as const }));
  if (mode === 'api') {
    const res = await apiLogin(trimmed, password).catch((e: Error) => {
      throw new Error(e instanceof TypeError || e.name === 'AbortError' || e.message.startsWith('HTTP') ? 'Sunucuya ulaşılamadı. Biraz sonra tekrar deneyin.' : e.message);
    });
    setAuthToken(res.token);
    session = toSession(res.user, res.token);
  } else {
    await new Promise((r) => setTimeout(r, 450)); // feels like a request; keeps the loading state visible
    session = toSession(checkLogin(trimmed, password));
  }
  try {
    (remember ? window.localStorage : window.sessionStorage).setItem(KEY, JSON.stringify(session));
  } catch {
    /* storage blocked: the session just will not survive a reload */
  }
  return session;
}

export function signOut(session?: Session | null) {
  if (session?.token) void apiLogout().catch(() => {}); // best effort; the token is dropped either way
  setAuthToken(null);
  for (const s of storages()) {
    try {
      s.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
}

export function initials(name: string): string {
  const parts = name.split(' ').filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toLocaleUpperCase('tr') || '?';
}

export const departmentOf = (s: Session): DepartmentId | null => (s.role.kind === 'department' ? s.role.department : null);
/** Only the admin (Yönetici) gets account management in the panel; coordinators keep the console. */
export const canManageAccounts = (s: Session) => s.userRole === 'admin';
