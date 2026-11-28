// Citizen login by phone: number normalisation and one-time SMS codes.
// No SMS provider yet: in "dev" mode the code is returned to the app as `devCode` (contract) and
// logged. Codes live in memory (hashed): a restart only means asking for a new code.
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { config } from './config.ts';

/**
 * Accepts what people type in Turkey ("0532 123 45 67", "532…", "+90 532…", "90532…") and returns
 * E.164 (+905321234567). Other countries: only an explicit "+<country><number>" is accepted.
 */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  let d = raw.replace(/\D/g, '');
  if (raw.startsWith('+') && !d.startsWith('90')) return /^\d{8,15}$/.test(d) ? `+${d}` : null;
  if (d.startsWith('90') && d.length === 12) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  return /^5\d{9}$/.test(d) ? `+90${d}` : null; // Turkish mobile numbers start with 5
}

/** "+905321234567" → "+90 532 *** ** 67" for logs (never log full numbers). */
export const maskPhone = (p: string) => (p.length > 6 ? `${p.slice(0, 6)} *** ** ${p.slice(-2)}` : '***');

interface PendingCode {
  hash: string;
  expiresAt: number;
  attemptsLeft: number;
  sentAt: number;
  /** Codes sent in the current hour, against SMS abuse. */
  sentThisHour: number;
  hourStart: number;
}

const CODE_TTL_MS = 5 * 60_000;
const MAX_ATTEMPTS = 5;
export const RESEND_SEC = config.sms.resendSec;
const MAX_PER_HOUR = 5;

const pending = new Map<string, PendingCode>();
const hash = (phone: string, code: string) => createHash('sha256').update(`${phone}:${code}`).digest('hex');

export type StartResult = { ok: true; code: string } | { ok: false; reason: 'too_soon'; waitSec: number } | { ok: false; reason: 'hourly_limit' };

/** Creates (or replaces) the code for this number, respecting the resend wait and hourly cap. */
export function issueCode(phone: string, now = Date.now()): StartResult {
  const prev = pending.get(phone);
  if (prev) {
    const waitSec = Math.ceil((prev.sentAt + RESEND_SEC * 1000 - now) / 1000);
    if (waitSec > 0) return { ok: false, reason: 'too_soon', waitSec };
  }
  const sameHour = prev && now - prev.hourStart < 3_600_000;
  const sentThisHour = sameHour ? prev!.sentThisHour : 0;
  if (sentThisHour >= MAX_PER_HOUR) return { ok: false, reason: 'hourly_limit' };

  const code = config.sms.devFixedCode ?? String(randomInt(0, 1_000_000)).padStart(6, '0');
  pending.set(phone, {
    hash: hash(phone, code),
    expiresAt: now + CODE_TTL_MS,
    attemptsLeft: MAX_ATTEMPTS,
    sentAt: now,
    sentThisHour: sentThisHour + 1,
    hourStart: sameHour ? prev!.hourStart : now,
  });
  return { ok: true, code };
}

export type CheckResult = 'ok' | 'wrong' | 'expired' | 'too_many';

/** Checks a code; a correct code is single-use. */
export function checkCode(phone: string, code: string, now = Date.now()): CheckResult {
  const p = pending.get(phone);
  if (!p || p.expiresAt < now) return 'expired';
  if (p.attemptsLeft <= 0) return 'too_many';
  const a = Buffer.from(p.hash, 'hex');
  const b = Buffer.from(hash(phone, code.trim()), 'hex');
  if (!timingSafeEqual(a, b)) {
    p.attemptsLeft--;
    return p.attemptsLeft <= 0 ? 'too_many' : 'wrong';
  }
  // Keep the entry (with its resend clock) but make the code unusable.
  p.expiresAt = 0;
  return 'ok';
}

/**
 * Delivers the code. Only the demo mode exists so far: the caller returns it as devCode. A real
 * provider (Netgsm, İleti Merkezi, Twilio…) would be called here and devCode would be omitted.
 */
export async function sendCode(phone: string, code: string): Promise<{ devCode?: string }> {
  if (config.sms.mode === 'dev') {
    console.log(`[sms] dev mode, code for ${maskPhone(phone)}: ${code}`);
    return { devCode: code };
  }
  throw new Error(`SMS_MODE "${config.sms.mode}" has no provider configured`);
}
