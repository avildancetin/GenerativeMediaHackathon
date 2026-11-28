import { router } from 'expo-router';

import { ApiError } from '@/api/http';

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

/** Leave the sign-in flow, back to wherever it was opened from. */
export function closeAuth() {
  if (router.canDismiss()) router.dismissAll();
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * Text for a failed sign-in step. The backend's own Turkish message for what the citizen can fix
 * (wrong or expired code, too many tries, bad number); a generic line for everything else.
 */
export function authErrorText(e: unknown, generic: string): string {
  if (e instanceof ApiError) return [400, 410, 422, 429].includes(e.status) ? e.message : generic;
  return e instanceof Error && e.message ? e.message : generic; // mock mode
}
