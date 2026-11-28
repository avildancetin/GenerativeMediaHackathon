// Zero-setup storage: everything in one JSON file (data/db.json). Single process only.
import fs from 'node:fs';
import path from 'node:path';
import type { Issue, Notification, PushRegistration, Report } from '../types.ts';
import { createLock, renameDirectorate, upgradeIssue, upgradeReport, type IssueFilter, type ReportFilter, type Session, type Store, type StoredUser } from './types.ts';

interface Db {
  version: 1;
  reports: Report[];
  issues: Issue[];
  users: StoredUser[];
  sessions: Session[];
  pushTokens: (PushRegistration & { updatedAt: string })[];
  confirmations: { issueId: string; reporterId: string; createdAt: string }[];
  notifications: Notification[];
}

const empty = (): Db => ({ version: 1, reports: [], issues: [], users: [], sessions: [], pushTokens: [], confirmations: [], notifications: [] });
const clone = <T>(x: T): T => structuredClone(x); // callers must not mutate the in-memory db

export function createJsonStore(dataDir: string): Store {
  const file = path.join(dataDir, 'db.json');
  let db = empty();

  const persist = () => {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, file); // atomic on the same filesystem
  };
  const putIssue = (issue: Issue) => {
    const i = db.issues.findIndex((x) => x.id === issue.id);
    if (i === -1) db.issues.push(clone(issue));
    else db.issues[i] = clone(issue);
  };
  const newestFirst = (a: Report, b: Report) => b.createdAt.localeCompare(a.createdAt);

  return {
    kind: 'json',
    describe: `JSON file ${file}`,
    withDedupeLock: createLock(),

    async init() {
      try {
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<Db>;
        db = { ...empty(), ...parsed } as Db;
        db.issues = db.issues.map(upgradeIssue);
        db.reports = db.reports.map(upgradeReport);
        db.users = db.users.map((u) => (u.directorate ? { ...u, directorate: renameDirectorate(u.directorate)! } : u));
      } catch {
        db = empty();
      }
    },
    async close() {},

    async getReport(id) {
      const r = db.reports.find((x) => x.id === id);
      return r && upgradeReport(clone(r));
    },
    async listReports(f: ReportFilter = {}) {
      const list = db.reports
        .filter((r) => !f.reporterId || r.reporterId === f.reporterId)
        .filter((r) => !f.verdict || r.verdict === f.verdict)
        .filter((r) => !f.issueId || r.issueId === f.issueId)
        .filter((r) => !f.since || r.createdAt >= f.since)
        .sort(newestFirst);
      return clone(f.limit ? list.slice(0, f.limit) : list).map(upgradeReport);
    },
    async addReport(report) {
      db.reports.push(clone(report));
      persist();
    },
    async appendStage(reportId, stage) {
      const r = db.reports.find((x) => x.id === reportId);
      if (!r) return;
      r.pipeline.stages.push(stage);
      if (stage.costUsd) r.pipeline.totalCostUsd += stage.costUsd;
      persist();
    },

    async getIssue(id) {
      const i = db.issues.find((x) => x.id === id);
      return i && upgradeIssue(clone(i));
    },
    async listIssues(f: IssueFilter = {}) {
      return clone(
        db.issues
          .filter((i) => !f.statuses || f.statuses.includes(i.status))
          .filter((i) => !f.categories || f.categories.includes(i.category)),
      ).map(upgradeIssue);
    },
    async upsertIssue(issue) {
      putIssue(issue);
      persist();
    },
    async commit(report, issue) {
      if (issue) putIssue(issue);
      db.reports.push(clone(report));
      persist();
    },

    async addConfirmation(issueId, reporterId) {
      if (db.confirmations.some((c) => c.issueId === issueId && c.reporterId === reporterId)) return false;
      db.confirmations.push({ issueId, reporterId, createdAt: new Date().toISOString() });
      persist();
      return true;
    },
    async confirmersOf(issueId) {
      return db.confirmations.filter((c) => c.issueId === issueId).map((c) => c.reporterId);
    },

    async listUsers() {
      return clone(db.users);
    },
    async getUser(id) {
      const u = db.users.find((x) => x.id === id);
      return u && clone(u);
    },
    async getUserByPhone(phone) {
      const u = db.users.find((x) => x.phone === phone);
      return u && clone(u);
    },
    async getUserByEmail(email) {
      if (!email) return undefined; // citizens have ""
      const u = db.users.find((x) => x.email === email);
      return u && clone(u);
    },
    async addUser(user) {
      db.users.push(clone(user));
      persist();
    },
    async updateUser(user) {
      const i = db.users.findIndex((u) => u.id === user.id);
      if (i !== -1) db.users[i] = clone(user);
      persist();
    },

    async getSession(tokenHash) {
      const s = db.sessions.find((x) => x.tokenHash === tokenHash);
      return s && clone(s);
    },
    async addSession(session) {
      const now = new Date().toISOString();
      db.sessions = db.sessions.filter((s) => s.expiresAt > now); // drop expired while writing anyway
      db.sessions.push(clone(session));
      persist();
    },
    async deleteSession(tokenHash) {
      const before = db.sessions.length;
      db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
      if (db.sessions.length !== before) persist();
    },
    async deleteSessionsForUser(userId) {
      db.sessions = db.sessions.filter((s) => s.userId !== userId);
      persist();
    },
    async deleteUser(id) {
      db.users = db.users.filter((u) => u.id !== id);
      db.sessions = db.sessions.filter((s) => s.userId !== id);
      db.pushTokens = db.pushTokens.filter((t) => t.reporterId !== id);
      persist();
    },

    async pushTokensFor(reporterIds) {
      return db.pushTokens
        .filter((t) => reporterIds.includes(t.reporterId))
        .map(({ expoPushToken, reporterId }) => ({ expoPushToken, reporterId }));
    },
    async upsertPushToken(reg) {
      db.pushTokens = db.pushTokens.filter((t) => t.expoPushToken !== reg.expoPushToken);
      db.pushTokens.push({ ...reg, updatedAt: new Date().toISOString() });
      persist();
    },
    async deletePushToken(token) {
      const before = db.pushTokens.length;
      db.pushTokens = db.pushTokens.filter((t) => t.expoPushToken !== token);
      if (db.pushTokens.length !== before) persist();
    },

    async addNotifications(list) {
      db.notifications.push(...clone(list));
      persist();
    },
    async listNotifications(audience, limit = 100) {
      return clone(db.notifications.filter((n) => n.audience === audience).toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit));
    },
    async markNotificationsRead(audience, ids) {
      for (const n of db.notifications) if (n.audience === audience && (!ids || ids.includes(n.id))) n.read = true;
      persist();
    },

    async replaceAll(next) {
      db = {
        version: 1,
        reports: clone(next.reports),
        issues: clone(next.issues),
        users: next.users ? clone(next.users) : db.users,
        sessions: next.users ? [] : db.sessions,
        pushTokens: db.pushTokens,
        confirmations: [], // they belong to the replaced issues
        notifications: clone(next.notifications ?? []),
      };
      persist();
    },
  };
}
