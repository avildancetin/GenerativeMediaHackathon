// DEMO SESSION ONLY. docs/API_CONTRACT.md has no authentication yet, so this does not verify
// anything: any well-formed email and non-empty password signs in. The password is never stored.
// Replace signIn() with a real backend call once the contract defines one.

export interface Session {
  email: string;
  name: string;
  signedInAt: string;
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
      if (raw) return JSON.parse(raw) as Session;
    } catch {
      /* ignore corrupt or blocked storage */
    }
  }
  return null;
}

/** "ayse.yilmaz@kadikoy.bel.tr" → "Ayse Yilmaz" */
function nameFromEmail(email: string): string {
  return email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toLocaleUpperCase('tr') + p.slice(1))
    .join(' ');
}

export async function signIn(email: string, password: string, remember: boolean): Promise<Session> {
  await new Promise((r) => setTimeout(r, 450)); // feels like a request; keeps the loading state visible
  const trimmed = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(trimmed)) throw new Error('Geçerli bir e-posta adresi girin.');
  if (!password) throw new Error('Şifrenizi girin.');

  const session: Session = { email: trimmed, name: nameFromEmail(trimmed), signedInAt: new Date().toISOString() };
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
