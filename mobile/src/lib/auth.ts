/**
 * The citizen's session: bearer token + user, kept in SecureStore (AsyncStorage in the browser
 * preview, which has no SecureStore). Viewing is public; reporting, "Ben de gördüm" and push need a
 * signed-in citizen whose name is set (team decision against spam, see the contract).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import type { AuthResponse, User } from '@/api/types';

import { getReporterId } from './reporter-id';

const KEY = 'civiclens.session';
const PROMPT_KEY = 'civiclens.authPromptSeen';

type Session = { token: string; expiresAt: string; user: User };

let session: Session | null = null;
let loaded = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

const storage = {
  get: (k: string) => (Platform.OS === 'web' ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v)),
  del: (k: string) => (Platform.OS === 'web' ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k)),
};

export const authStore = {
  get: () => session,
  isLoaded: () => loaded,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  /** Called once at startup. An expired session is dropped. */
  async load() {
    try {
      const raw = await storage.get(KEY);
      const s = raw ? (JSON.parse(raw) as Session) : null;
      session = s && new Date(s.expiresAt).getTime() > Date.now() ? s : null;
    } catch {
      session = null;
    }
    loaded = true;
    notify();
  },
  async signIn(auth: AuthResponse) {
    session = { token: auth.token, expiresAt: auth.expiresAt, user: auth.user };
    notify();
    await storage.set(KEY, JSON.stringify(session)).catch(() => {});
  },
  async signOut() {
    session = null;
    notify();
    await storage.del(KEY).catch(() => {});
  },
  /** After the name step (PATCH /api/auth/me). */
  async updateUser(user: User) {
    if (!session) return;
    session = { ...session, user };
    notify();
    await storage.set(KEY, JSON.stringify(session)).catch(() => {});
  },
  /** For the HTTP client. */
  token: () => session?.token ?? null,
};

/** May act (report, "Ben de gördüm", push): signed in and the name is set. */
export function canAct(s: Session | null = session): boolean {
  return !!s && s.user.displayName.trim().length >= 2;
}

export function useCanAct() {
  return canAct(useSession());
}

export function useSession() {
  return useSyncExternalStore(authStore.subscribe, authStore.get, authStore.get);
}

/**
 * Who reports: the account (the backend credits everything to `user.id` and ignores the form
 * field). The device id only remains as a harmless fallback for filters while signed out.
 */
export async function getActiveReporterId(): Promise<string> {
  return session?.user.id ?? getReporterId();
}

/** The sign-in screen is offered once, on first launch; it can always be reached from Profil. */
export async function shouldOfferSignIn(): Promise<boolean> {
  if (session) return false;
  try {
    return (await AsyncStorage.getItem(PROMPT_KEY)) !== '1';
  } catch {
    return false;
  }
}

export async function markSignInOffered() {
  await AsyncStorage.setItem(PROMPT_KEY, '1').catch(() => {});
}

/** "+905321234567" → "+90 532 123 45 67" */
export function formatPhone(e164: string): string {
  const d = e164.replace(/\D/g, '').replace(/^90/, '');
  if (d.length !== 10) return e164;
  return `+90 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}
