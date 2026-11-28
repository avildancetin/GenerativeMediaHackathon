// Two ways to sign in, picked by whether the backend answers (api/client.ts detectDataMode):
// - Backend up: real login, POST /api/auth/login → bearer token (docs/API_CONTRACT.md "Accounts").
//   Every backend role (admin, coordinator, staff) gets the coordinator view; the backend has no
//   departments yet.
// - Backend down (fixture mode): the demo accounts below, checked in the client with a shared demo
//   password. Not access control; it only shows the department workflow.
// The password is never stored.

import { apiLogin, apiLogout, detectDataMode, setAuthToken } from '../api/client';
import type { UserRole } from '../types/contract';
import type { DepartmentId, Role } from '../types/proposed';

export interface Session {
  email: string;
  name: string;
  role: Role;
  signedInAt: string;
  /** Backend sessions only. */
  token?: string;
  backendRole?: UserRole;
}

export interface Account {
  email: string;
  name: string;
  role: Role;
}

/** Shared demo password for every account below. */
export const DEMO_PASSWORD = 'demo1234';

const dept = (email: string, name: string, department: DepartmentId): Account => ({ email, name, role: { kind: 'department', department } });

export const ACCOUNTS: Account[] = [
  { email: 'admin@bel.tr', name: 'Belediye Koordinatörü', role: { kind: 'admin' } },
  dept('iski@bel.tr', 'İSKİ', 'iski'),
  dept('fen@bel.tr', 'Fen İşleri Müdürlüğü', 'fen_isleri'),
  dept('destek@bel.tr', 'Destek Hizmetleri Müdürlüğü', 'destek_hizmetleri'),
  dept('trafik@bel.tr', 'Trafik Müdürlüğü', 'trafik'),
  dept('park@bel.tr', 'Park ve Bahçeler Müdürlüğü', 'park_bahce'),
  dept('temizlik@bel.tr', 'Temizlik İşleri Müdürlüğü', 'temizlik'),
];

/** Accounts created by the backend's `npm run seed` (docs/API_CONTRACT.md), for one-click fill. */
export const BACKEND_DEMO_PASSWORD = 'demo12345';
export const BACKEND_DEMO_ACCOUNTS: { email: string; label: string }[] = [
  { email: 'admin@demo.city', label: 'Yönetici' },
  { email: 'koordinator@demo.city', label: 'Koordinatör' },
  { email: 'staff@demo.city', label: 'Personel' },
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
      // Backend sessions carry a token; demo sessions must match a current demo account.
      if (session.token && session.role) {
        setAuthToken(session.token);
        return session;
      }
      if (session.role && ACCOUNTS.some((a) => a.email === session.email)) return session;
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
    session = {
      email: res.user.email,
      name: res.user.displayName,
      role: { kind: 'admin' },
      backendRole: res.user.role,
      token: res.token,
      signedInAt: new Date().toISOString(),
    };
    setAuthToken(res.token);
  } else {
    await new Promise((r) => setTimeout(r, 450)); // feels like a request; keeps the loading state visible
    const account = ACCOUNTS.find((a) => a.email === trimmed);
    if (!account) throw new Error('Bu e-posta ile kayıtlı bir hesap yok.');
    if (password !== DEMO_PASSWORD) throw new Error('Şifre hatalı.');
    session = { email: account.email, name: account.name, role: account.role, signedInAt: new Date().toISOString() };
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

export const isAdmin = (s: Session) => s.role.kind === 'admin';
export const departmentOf = (s: Session): DepartmentId | null => (s.role.kind === 'department' ? s.role.department : null);
