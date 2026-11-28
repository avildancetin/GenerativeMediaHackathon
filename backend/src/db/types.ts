// The storage interface. Two implementations: Postgres (Supabase) when DATABASE_URL is set, and a
// JSON file for zero-setup local development (repo rule: the backend runs with no setup).
import { config } from '../config.ts';
import { CATEGORY_TR } from '../tr.ts';
import { CATEGORY_IDS, SUGGESTED_DIRECTORATE, type CategoryId, type DirectorateId, type Notification, type NotificationAudience, type Issue, type IssueStatus, type PipelineStage, type PushRegistration, type Report, type ReportVerdict, type User } from '../types.ts';

/** Never leaves the backend: routes return publicUser() instead. */
export interface StoredUser extends User {
  /** Staff/admin only; citizens log in by phone and have none. */
  passwordHash: string | null;
}

export interface Session {
  tokenHash: string; // sha256 of the bearer token; the token itself is never stored
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface ReportFilter {
  reporterId?: string;
  verdict?: ReportVerdict;
  issueId?: string;
  /** ISO timestamp, inclusive. */
  since?: string;
  limit?: number;
}

export interface IssueFilter {
  statuses?: readonly IssueStatus[];
  categories?: readonly CategoryId[];
}

export interface Store {
  readonly kind: 'json' | 'postgres';
  /** Human-readable target for logs (never includes a password). */
  readonly describe: string;
  init(): Promise<void>;
  close(): Promise<void>;

  // reports (lists are newest first)
  getReport(id: string): Promise<Report | undefined>;
  listReports(filter?: ReportFilter): Promise<Report[]>;
  addReport(report: Report): Promise<void>;
  /** Late stages (fix preview) are appended after the response was sent. */
  appendStage(reportId: string, stage: PipelineStage): Promise<void>;

  // issues
  getIssue(id: string): Promise<Issue | undefined>;
  listIssues(filter?: IssueFilter): Promise<Issue[]>;
  upsertIssue(issue: Issue): Promise<void>;
  /** Report + its (new or updated) issue, atomically. */
  commit(report: Report, issue: Issue | null): Promise<void>;
  /**
   * Serialises "find nearby issues → decide → write" so two simultaneous reports of the same
   * pothole cannot both create a new issue (also across backend instances on Postgres).
   */
  withDedupeLock<T>(fn: () => Promise<T>): Promise<T>;

  // "Ben de gördüm" confirmations (one per issue + reporterId)
  /** Records the confirmation; false when this reporterId had already confirmed the issue. */
  addConfirmation(issueId: string, reporterId: string): Promise<boolean>;
  confirmersOf(issueId: string): Promise<string[]>;

  // accounts
  listUsers(): Promise<StoredUser[]>;
  getUser(id: string): Promise<StoredUser | undefined>;
  getUserByEmail(email: string): Promise<StoredUser | undefined>;
  getUserByPhone(phone: string): Promise<StoredUser | undefined>;
  addUser(user: StoredUser): Promise<void>;
  updateUser(user: StoredUser): Promise<void>;
  getSession(tokenHash: string): Promise<Session | undefined>;
  addSession(session: Session): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteSessionsForUser(userId: string): Promise<void>;
  /** Deletes the account, its sessions and its push tokens. Reports and history keep their copies. */
  deleteUser(id: string): Promise<void>;

  // push tokens (one row per token; a token belongs to whoever registered it last)
  pushTokensFor(reporterIds: string[]): Promise<PushRegistration[]>;
  upsertPushToken(reg: PushRegistration): Promise<void>;
  deletePushToken(expoPushToken: string): Promise<void>;

  // notifications (newest first)
  addNotifications(list: Notification[]): Promise<void>;
  listNotifications(audience: NotificationAudience, limit?: number): Promise<Notification[]>;
  /** Marks the given ids (or all) of this audience read. */
  markNotificationsRead(audience: NotificationAudience, ids?: string[]): Promise<void>;

  /** Seed: replaces reports and issues; replaces accounts (and their sessions) only when given. */
  replaceAll(next: { reports: Report[]; issues: Issue[]; users?: StoredUser[]; notifications?: Notification[] }): Promise<void>;
}

/**
 * Photos served by this backend (mock uploads, seed placeholders) live under /uploads/. Their stored
 * host is whatever PUBLIC_URL was at write time; rewrite it to the current PUBLIC_URL on read, so
 * switching to a LAN IP or tunnel only needs a restart, not a reseed. Other hosts (fal storage) are
 * left alone.
 */
export function rehost(url: string | undefined): string | undefined {
  if (!url) return url;
  const m = /^https?:\/\/[^/]+(\/uploads\/.+)$/.exec(url);
  return m ? `${config.publicUrl}${m[1]}` : url;
}

/** A category id that no longer exists in old data is read as "other". */
const upgradeCategory = (c: string): Issue['category'] => ((CATEGORY_IDS as readonly string[]).includes(c) ? (c as Issue['category']) : 'other');
/** Issue titles (= category labels) that were renamed. */
const RENAMED_TITLES: Record<string, string> = {
  'Tıkalı rögar / su birikintisi': 'Drenaj / su birikintisi',
};

/** Reports saved under a removed category id are read with the current one. */
export function upgradeReport(r: Report): Report {
  const category = upgradeCategory(r.analysis.category);
  const out = category === r.analysis.category ? r : { ...r, analysis: { ...r.analysis, category } };
  return { ...out, photoUrl: rehost(out.photoUrl)! };
}

/**
 * Old issues: removed category ids are mapped to the current one, and issues saved before
 * statusHistory existed get a best-effort history, so the type always holds.
 */
export function upgradeIssue(issue: Issue): Issue {
  const category = upgradeCategory(issue.category);
  const title = category !== issue.category ? CATEGORY_TR[category] : (RENAMED_TITLES[issue.title] ?? issue.title);
  const renamed = { ...issue, category, title };
  const i = category === issue.category && renamed.title === issue.title ? issue : renamed;
  const urls = { coverPhotoUrl: rehost(i.coverPhotoUrl)!, ...(i.fixPreviewUrl ? { fixPreviewUrl: rehost(i.fixPreviewUrl) } : {}) };
  // Issues saved before directorates existed wait unassigned in the Koordinatör's inbox.
  const routing = {
    suggestedDirectorate: SUGGESTED_DIRECTORATE[i.category],
    directorate: renameDirectorate(i.directorate ?? null),
    assignmentHistory: Array.isArray(i.assignmentHistory)
      ? i.assignmentHistory.map((h) => ({ ...h, from: renameDirectorate(h.from), to: renameDirectorate(h.to) }))
      : [],
  };
  if (Array.isArray(i.statusHistory)) return { ...i, ...urls, ...routing };
  const history: Issue['statusHistory'] = [{ from: null, to: 'open', at: i.createdAt, by: null }];
  if (i.status !== 'open') history.push({ from: 'open', to: i.status, at: i.resolvedAt ?? i.updatedAt, by: null });
  return { ...i, ...urls, ...routing, statusHistory: history };
}

/** Unit ids renamed on 2026-11-28 (to the dashboard's ids). */
const RENAMED_DIRECTORATES: Record<string, DirectorateId> = { park_bahceler: 'park_bahce', temizlik_isleri: 'temizlik' };
export const renameDirectorate = (d: DirectorateId | null): DirectorateId | null => (d ? (RENAMED_DIRECTORATES[d] ?? d) : null);

/** In-process mutex (a promise chain). */
export function createLock() {
  let chain: Promise<unknown> = Promise.resolve();
  return function withLock<T>(fn: () => Promise<T>): Promise<T> {
    const run = chain.then(fn, fn);
    chain = run.catch(() => undefined);
    return run;
  };
}
