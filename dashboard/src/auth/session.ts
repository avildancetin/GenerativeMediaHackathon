// DEMO ACCOUNTS ONLY. docs/API_CONTRACT.md has no authentication yet, so the accounts below live in
// the client and the password is a shared demo value. This is not access control: the backend has
// to check credentials and scope data by role (see types/proposed.ts). The password is never stored.

import type { DepartmentId, Role } from '../types/proposed';

export interface Session {
  email: string;
  name: string;
  role: Role;
  signedInAt: string;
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
      // Sessions from before roles existed (or for removed accounts) must sign in again.
      if (session.role && ACCOUNTS.some((a) => a.email === session.email)) return session;
    } catch {
      /* ignore corrupt or blocked storage */
    }
  }
  return null;
}

export async function signIn(email: string, password: string, remember: boolean): Promise<Session> {
  await new Promise((r) => setTimeout(r, 450)); // feels like a request; keeps the loading state visible
  const trimmed = email.trim().toLocaleLowerCase('tr');
  if (!EMAIL_PATTERN.test(trimmed)) throw new Error('Geçerli bir e-posta adresi girin.');
  if (!password) throw new Error('Şifrenizi girin.');
  const account = ACCOUNTS.find((a) => a.email === trimmed);
  if (!account) throw new Error('Bu e-posta ile kayıtlı bir hesap yok.');
  if (password !== DEMO_PASSWORD) throw new Error('Şifre hatalı.');

  const session: Session = { email: account.email, name: account.name, role: account.role, signedInAt: new Date().toISOString() };
  try {
    (remember ? window.localStorage : window.sessionStorage).setItem(KEY, JSON.stringify(session));
  } catch {
    /* storage blocked: the session just will not survive a reload */
  }
  return session;
}

export function signOut() {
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
