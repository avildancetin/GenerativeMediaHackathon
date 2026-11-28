import { router } from 'expo-router';

import { api } from '@/api';
import { ApiError } from '@/api/http';
import { config } from '@/lib/config';
import { authStore, canAct } from '@/lib/auth';

/** Phone input "532 123 45 67" (any spacing, optional leading 0 / +90) → "+905321234567", or null. */
export function toE164(input: string): string | null {
  let d = input.replace(/\D/g, '');
  if (d.startsWith('90') && d.length === 12) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  return /^5\d{9}$/.test(d) ? `+90${d}` : null;
}

/** Digits typed so far → "532 123 45 67" as the citizen types. */
export function formatTyping(input: string): string {
  let d = input.replace(/\D/g, '');
  if (d.startsWith('90') && d.length > 10) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  d = d.slice(0, 10);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)].filter(Boolean).join(' ');
}

/** Why sign-in was opened: the action to continue with once the citizen is in. */
export type AuthReason = 'report' | 'join' | 'profile';

/** Leave the sign-in flow, back to wherever it was opened from; a report continues into the camera. */
export function closeAuth(reason?: string) {
  if (router.canDismiss()) router.dismissAll();
  if (router.canGoBack()) router.back();
  else router.replace('/');
  if (reason === 'report') setTimeout(() => router.push('/report/camera'), 350);
}

/**
 * Gate for actions that need a citizen with a name. Returns true when allowed; otherwise opens
 * sign-in (or just the name step for a signed-in citizen without one) and returns false.
 */
export function requireCitizen(reason: AuthReason): boolean {
  const s = authStore.get();
  if (canAct(s)) return true;
  if (s) router.push({ pathname: '/auth/name', params: { reason } });
  else router.push({ pathname: '/auth', params: { reason } });
  return false;
}

/**
 * Text for a failed sign-in step. The backend's own Turkish message for what the citizen can fix
 * (wrong or expired code, too many tries, bad number); a generic line for everything else.
 */
export function authErrorText(e: unknown, generic: string, own: number[] = [400, 410, 422, 429]): string {
  if (e instanceof ApiError) return own.includes(e.status) ? e.message : generic;
  // Mock mode throws Turkish messages; real network errors are English ("Network request failed").
  return config.useMock && e instanceof Error && e.message ? e.message : generic;
}

/**
 * At launch, check the stored session with the backend (GET /api/auth/me). A token it does not know
 * (made in mock mode, expired, revoked) is dropped, so the app asks for sign-in instead of failing
 * on the first report; a valid one refreshes the user (name changes from another device).
 */
export async function verifySession(): Promise<void> {
  if (config.useMock || !authStore.get()) return;
  try {
    const { user } = await api.me();
    await authStore.updateUser(user);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) await authStore.signOut();
    // Offline or server down: keep the session, the next request decides.
  }
}
