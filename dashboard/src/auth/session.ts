// Staff session for the console.
// - Backend up: a real login (POST /api/auth/login, staff and admins only, contract "Accounts"). The
//   backend returns a bearer token that api/client.ts keeps and sends on every request; status
//   changes need it. Wrong credentials and citizen accounts get the backend's Turkish error.
// - Fixture mode (no backend): the demo sign-in as before; any well-formed email and non-empty
//   password signs in, nothing is verified.
// The password is never stored.
import { backendAvailable, currentUser, login, logout, session as apiSession } from '../api/client';
import type { UserRole } from '../types/contract';

export interface Session {
  email: string;
  name: string;
  signedInAt: string;
  /** 'api' = real backend login (a token exists); 'demo' = fixture mode. */
  mode: 'api' | 'demo';
  role?: UserRole;
}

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
      const parsed = JSON.parse(raw) as Session;
      // Older demo sessions have no mode; a real-login session without its token is not usable.
      const session: Session = { ...parsed, mode: parsed.mode ?? 'demo' };
      if (session.mode === 'api' && !apiSession.token) return null;
      return session;
    } catch {
      /* ignore corrupt or blocked storage */
    }
  }
  return null;
}

/** "ayse.yilmaz@kadikoy.bel.tr" → "Ayse Yilmaz" (demo mode only; real logins use the account name) */
function nameFromEmail(email: string): string {
  return email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toLocaleUpperCase('tr') + p.slice(1))
    .join(' ');
}

function save(session: Session, remember: boolean) {
  try {
    (remember ? window.localStorage : window.sessionStorage).setItem(KEY, JSON.stringify(session));
  } catch {
    /* storage blocked: the session just will not survive a reload */
  }
}

export async function signIn(email: string, password: string, remember: boolean): Promise<Session> {
  const trimmed = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(trimmed)) throw new Error('Geçerli bir e-posta adresi girin.');
  if (!password) throw new Error('Şifrenizi girin.');

  if (await backendAvailable()) {
    // Real login. Errors (wrong password, citizen account, too many attempts) come from the backend
    // in Turkish and are shown as they are.
    const user = await login(trimmed, password, remember);
    const session: Session = {
      email: user.email,
      name: user.displayName,
      signedInAt: new Date().toISOString(),
      mode: 'api',
      role: user.role,
    };
    save(session, remember);
    return session;
  }

  await new Promise((r) => setTimeout(r, 450)); // demo: feels like a request; keeps the loading state visible
  const session: Session = { email: trimmed, name: nameFromEmail(trimmed), signedInAt: new Date().toISOString(), mode: 'demo' };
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
    return (await currentUser()) !== null;
  } catch {
    return true; // backend unreachable right now: keep the session, the next request decides
  }
}

export function initials(name: string): string {
  const parts = name.split(' ').filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toLocaleUpperCase('tr') || '?';
}
