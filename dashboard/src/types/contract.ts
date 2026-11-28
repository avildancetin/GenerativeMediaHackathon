// The API contract comes from shared/ (`@shared`, see shared/AGENTS.md); docs/API_CONTRACT.md is the
// source of truth. This file only re-exports it plus a few dashboard-side conveniences.

export * from '@shared';
import { computePriority as sharedComputePriority, type CategoryId, type IssueDetailResponse, type PriorityBreakdown, type Severity } from '@shared';

/** GET /api/issues/:id response. */
export type IssueDetail = IssueDetailResponse;

/** Positional wrapper around the shared priority formula, used by the fixture backend. */
export function computePriority(
  severity: Severity,
  reportCount: number,
  category: CategoryId,
  createdAt: string,
  now = Date.now(),
): { priorityScore: number; priorityBreakdown: PriorityBreakdown } {
  return sharedComputePriority({ severity, reportCount, category, createdAt, now: new Date(now) });
}

/** Maximum points per part, for drawing the breakdown bars. */
export const PRIORITY_MAX: PriorityBreakdown = { severity: 50, reports: 25, category: 15, age: 10 };
