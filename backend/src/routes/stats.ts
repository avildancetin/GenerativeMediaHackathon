import { Hono } from 'hono';
import { store } from '../store.ts';
import { ISSUE_STATUSES, type CategoryId, type IssueStatus, type Stats } from '../types.ts';

export const stats = new Hono();

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

export function computeStats(): Stats {
  const issues = store.listIssues();
  const reports = store.listReports();

  const byStatus = Object.fromEntries(ISSUE_STATUSES.map((s) => [s, 0])) as Record<IssueStatus, number>;
  const byCategory: Partial<Record<CategoryId, number>> = {};
  for (const i of issues) {
    byStatus[i.status]++;
    byCategory[i.category] = (byCategory[i.category] ?? 0) + 1;
  }

  // Latency / cost only from reports that went through a pipeline in this server (not seed data).
  const timed = reports.filter((r) => r.pipeline.stages.length > 0);
  const ms = timed.map((r) => r.pipeline.totalMs).sort((a, b) => a - b);
  const totalCost = timed.reduce((s, r) => s + r.pipeline.totalCostUsd, 0);
  const p95 = ms.length ? ms[Math.min(ms.length - 1, Math.ceil(ms.length * 0.95) - 1)]! : 0;

  return {
    issues: byStatus,
    reports: {
      total: reports.length,
      accepted: reports.filter((r) => r.verdict === 'accepted').length,
      merged: reports.filter((r) => r.verdict === 'merged').length,
      rejected: reports.filter((r) => r.verdict === 'rejected').length,
    },
    byCategory,
    pipeline: {
      avgMs: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : 0,
      p95Ms: p95,
      totalCostUsd: round(totalCost, 6),
      avgCostUsd: timed.length ? round(totalCost / timed.length, 6) : 0,
    },
  };
}

stats.get('/', (c) => c.json(computeStats()));
