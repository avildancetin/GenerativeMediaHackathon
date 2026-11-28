// Fixture-mode accounts (backend down). Mirrors the backend's dashboard accounts: one admin
// (Yönetici, also manages accounts), one coordinator, and one staff account per department.
// Demo only: passwords live in memory in the browser. With the backend running, real accounts
// from POST /api/auth/login are used instead (auth/session.ts).

import type { CreateUserRequest, UpdateUserRequest, User } from '../types/contract';
import { DEPARTMENT_IDS, type DepartmentId } from '../types/proposed';
import { DEPARTMENT_LABELS } from '../lib/departments';

/** Shared demo password for the seeded fixture accounts. */
export const DEMO_PASSWORD = 'demo1234';
const PASSWORD_MIN = 8;

const created = '2026-11-20T09:00:00.000Z';
const user = (id: string, email: string, displayName: string, role: User['role'], department?: DepartmentId): User => ({
  id,
  email,
  displayName,
  role,
  createdAt: created,
  ...(department ? { department } : {}),
});

const DEPARTMENT_EMAILS: Record<DepartmentId, string> = {
  fen_isleri: 'fen@bel.tr',
  iski: 'iski@bel.tr',
  destek_hizmetleri: 'destek@bel.tr',
  trafik: 'trafik@bel.tr',
  park_bahce: 'park@bel.tr',
  temizlik: 'temizlik@bel.tr',
};

const accounts: { user: User; password: string }[] = [
  { user: user('usr_demo_owner', 'admin@bel.tr', 'Sistem Yöneticisi', 'admin'), password: DEMO_PASSWORD },
  { user: user('usr_demo_admin', 'koordinator@bel.tr', 'Belediye Koordinatörü', 'coordinator'), password: DEMO_PASSWORD },
  ...DEPARTMENT_IDS.map((d) => ({ user: user(`usr_demo_${d}`, DEPARTMENT_EMAILS[d], DEPARTMENT_LABELS[d], 'staff', d), password: DEMO_PASSWORD })),
];

/** The seeded accounts, for the login screen's one-click buttons. */
export const SEED_ACCOUNTS: User[] = accounts.map((a) => a.user);

export function checkLogin(email: string, password: string): User {
  const account = accounts.find((a) => a.user.email === email);
  if (!account) throw new Error('Bu e-posta ile kayıtlı bir hesap yok.');
  if (account.password !== password) throw new Error('E-posta veya şifre hatalı.');
  return structuredClone(account.user);
}

export function findAccount(email: string): User | undefined {
  return accounts.find((a) => a.user.email === email)?.user;
}

// --- /api/admin/users equivalents (the admin manages coordinators and staff) -------------------

export function listUsers(): User[] {
  return structuredClone(accounts.map((a) => a.user));
}

export function createUser(req: CreateUserRequest): User {
  const email = req.email.trim().toLocaleLowerCase('tr');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Geçerli bir e-posta adresi girin.');
  if (req.password.length < PASSWORD_MIN) throw new Error(`Şifre en az ${PASSWORD_MIN} karakter olmalı.`);
  if (accounts.some((a) => a.user.email === email)) throw new Error('Bu e-posta ile zaten bir hesap var.');
  if (req.department && req.role !== 'staff') throw new Error('Birim yalnızca personel hesaplarına verilebilir.');
  const next = user(`usr_${Math.random().toString(16).slice(2, 12)}`, email, req.displayName.trim() || email.split('@')[0]!, req.role, req.department);
  next.createdAt = new Date().toISOString();
  accounts.push({ user: next, password: req.password });
  return structuredClone(next);
}

export function updateUser(id: string, req: UpdateUserRequest): User {
  const account = accounts.find((a) => a.user.id === id);
  if (!account) throw new Error('Hesap bulunamadı.');
  if (account.user.role === 'admin') throw new Error('Yönetici hesabı buradan değiştirilemez.');
  const next = { ...account.user };
  if (req.role) next.role = req.role;
  if (req.displayName !== undefined) {
    if (req.displayName.trim().length < 2) throw new Error('Ad en az 2 karakter olmalı.');
    next.displayName = req.displayName.trim();
  }
  if (req.department !== undefined) {
    if (req.department && next.role !== 'staff') throw new Error('Birim yalnızca personel hesaplarına verilebilir.');
    if (req.department) next.department = req.department;
    else delete next.department;
  }
  if (next.role !== 'staff') delete next.department;
  account.user = next;
  return structuredClone(next);
}

export function resetPassword(id: string, newPassword: string) {
  const account = accounts.find((a) => a.user.id === id);
  if (!account) throw new Error('Hesap bulunamadı.');
  if (newPassword.length < PASSWORD_MIN) throw new Error(`Şifre en az ${PASSWORD_MIN} karakter olmalı.`);
  account.password = newPassword;
}
