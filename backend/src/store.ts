// The only module that touches persistence. A JSON file is plenty for a hackathon demo;
// swap the internals for SQLite later without changing callers.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.ts';
import type { Issue, PipelineStage, Report } from './types.ts';

interface Db {
  version: 1;
  reports: Report[];
  issues: Issue[];
}

const DB_FILE = path.join(config.dataDir, 'db.json');
const empty = (): Db => ({ version: 1, reports: [], issues: [] });

function load(): Db {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Db;
    return { ...empty(), ...parsed };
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

  replaceAll(next: { reports: Report[]; issues: Issue[] }) {
    db = { version: 1, ...next };
    persist();
  },
};
