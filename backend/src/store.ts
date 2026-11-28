// The only module that touches persistence. A JSON file is plenty for a hackathon demo;
// swap the internals for SQLite later without changing callers.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.ts';
import type { Issue, PipelineStage, PushRegistration, Report, User } from './types.ts';

/** Never leaves the backend: routes return publicUser() instead. */
export interface StoredUser extends User {
  passwordHash: string;
}

export interface Session {
  tokenHash: string; // sha256 of the bearer token; the token itself is never stored
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface Db {
  version: 1;
  reports: Report[];
  issues: Issue[];
  users: StoredUser[];
  sessions: Session[];
  pushTokens: (PushRegistration & { updatedAt: string })[];
}

const DB_FILE = path.join(config.dataDir, 'db.json');
const empty = (): Db => ({ version: 1, reports: [], issues: [], users: [], sessions: [], pushTokens: [] });

/** Issues saved before statusHistory existed get a best-effort history, so the type always holds. */
function upgradeIssue(i: Issue): Issue {
  if (Array.isArray(i.statusHistory)) return i;
  const history: Issue['statusHistory'] = [{ from: null, to: 'open', at: i.createdAt, by: null }];
  if (i.status !== 'open') history.push({ from: 'open', to: i.status, at: i.resolvedAt ?? i.updatedAt, by: null });
  return { ...i, statusHistory: history };
}

function load(): Db {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Db;
    const db = { ...empty(), ...parsed };
    db.issues = db.issues.map(upgradeIssue);
    return db;
  } catch {
    return empty();
  }
}

let db = load();

function persist() {
  fs.mkdirSync(config.dataDir, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE); // atomic on the same filesystem
}

// Serialises "read candidates → decide → write" so two simultaneous reports of the same pothole
// cannot both create a new issue.
let chain: Promise<unknown> = Promise.resolve();
export function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

export const store = {
  file: DB_FILE,

  listReports: (): readonly Report[] => db.reports,
  listIssues: (): readonly Issue[] => db.issues,
  getReport: (id: string) => db.reports.find((r) => r.id === id),
  getIssue: (id: string) => db.issues.find((i) => i.id === id),
  reportsForIssue: (issueId: string) => db.reports.filter((r) => r.issueId === issueId),
  reportsByReporter: (reporterId: string) => db.reports.filter((r) => r.reporterId === reporterId),

  addReport(report: Report) {
    db.reports.push(report);
    persist();
  },

  upsertIssue(issue: Issue) {
    const i = db.issues.findIndex((x) => x.id === issue.id);
    if (i === -1) db.issues.push(issue);
    else db.issues[i] = issue;
    persist();
  },

  /** Write a report and its issue in one persist. */
  commit(report: Report, issue: Issue | null) {
    db.reports.push(report);
    if (issue) {
      const i = db.issues.findIndex((x) => x.id === issue.id);
      if (i === -1) db.issues.push(issue);
      else db.issues[i] = issue;
    }
    persist();
  },

  /** Late stages (fix preview) are appended to the report after the response was sent. */
  appendStage(reportId: string, stage: PipelineStage) {
    const r = db.reports.find((x) => x.id === reportId);
    if (!r) return;
    r.pipeline.stages.push(stage);
    if (stage.costUsd) r.pipeline.totalCostUsd += stage.costUsd;
    persist();
  },

  // ---- accounts
  listUsers: (): readonly StoredUser[] => db.users,
  getUser: (id: string) => db.users.find((u) => u.id === id),
  getUserByEmail: (email: string) => db.users.find((u) => u.email === email),
  addUser(user: StoredUser) {
    db.users.push(user);
    persist();
  },
  updateUser(user: StoredUser) {
    const i = db.users.findIndex((u) => u.id === user.id);
    if (i !== -1) db.users[i] = user;
    persist();
  },

  getSession: (tokenHash: string) => db.sessions.find((s) => s.tokenHash === tokenHash),
  addSession(session: Session) {
    // Drop expired sessions while we are writing anyway.
    const now = Date.now();
    db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    db.sessions.push(session);
    persist();
  },
  deleteSession(tokenHash: string) {
    const before = db.sessions.length;
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    if (db.sessions.length !== before) persist();
  },
  deleteSessionsForUser(userId: string) {
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
    persist();
  },

  // ---- push tokens (one row per token; a token moves to whoever registered it last)
  pushTokensFor: (reporterIds: string[]) => db.pushTokens.filter((t) => reporterIds.includes(t.reporterId)),
  upsertPushToken(reg: PushRegistration) {
    db.pushTokens = db.pushTokens.filter((t) => t.expoPushToken !== reg.expoPushToken);
    db.pushTokens.push({ ...reg, updatedAt: new Date().toISOString() });
    persist();
  },
  deletePushToken(expoPushToken: string) {
    const before = db.pushTokens.length;
    db.pushTokens = db.pushTokens.filter((t) => t.expoPushToken !== expoPushToken);
    if (db.pushTokens.length !== before) persist();
  },

  /** Seed: replaces reports and issues; keeps accounts unless given. */
  replaceAll(next: { reports: Report[]; issues: Issue[]; users?: StoredUser[] }) {
    db = {
      version: 1,
      reports: next.reports,
      issues: next.issues,
      users: next.users ?? db.users,
      sessions: next.users ? [] : db.sessions,
      pushTokens: db.pushTokens,
    };
    persist();
  },
};
