// Pure functions defined by docs/API_CONTRACT.md ("Rules both sides rely on").
import { randomBytes } from 'node:crypto';
import {
  CATEGORY_WEIGHTS,
  type CategoryId,
  type GeoPoint,
  type Issue,
  type PriorityBreakdown,
  type ReportVerdict,
  type Severity,
} from './types.ts';

const round1 = (n: number) => Math.round(n * 10) / 10;
const DAY_MS = 86_400_000;

export function computePriority(input: {
  severity: Severity;
  reportCount: number;
  category: CategoryId;
  createdAt: string;
  /** Age stops growing once the issue is closed. */
  until?: string;
  now?: Date;
}): { priorityScore: number; priorityBreakdown: PriorityBreakdown } {
  const end = input.until ? new Date(input.until) : (input.now ?? new Date());
  const daysOpen = Math.max(0, (end.getTime() - new Date(input.createdAt).getTime()) / DAY_MS);
  const breakdown: PriorityBreakdown = {
    severity: round1(((input.severity - 1) / 4) * 50),
    reports: round1(Math.min(25, Math.log10(Math.max(1, input.reportCount)) * 25)),
    category: round1(CATEGORY_WEIGHTS[input.category] * 15),
    age: round1(Math.min(10, daysOpen)),
  };
  const total = breakdown.severity + breakdown.reports + breakdown.category + breakdown.age;
  return { priorityScore: Math.round(Math.min(100, total)), priorityBreakdown: breakdown };
}

/** Recompute the time-dependent age part when an issue is read. */
export function withFreshPriority(issue: Issue, now = new Date()): Issue {
  const closedAt =
    issue.status === 'resolved' || issue.status === 'dismissed'
      ? (issue.resolvedAt ?? issue.updatedAt)
      : undefined;
  return { ...issue, ...computePriority({ ...issue, until: closedAt, now }) };
}

export const POINTS = { accepted: 10, merged: 5, rejected: 0, resolvedBonus: 20 } as const;
export const pointsFor = (verdict: ReportVerdict): number => POINTS[verdict];

/** Great-circle distance in metres. */
export function distanceM(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const newId = (prefix: 'rep' | 'iss' | 'ntf') => `${prefix}_${randomBytes(5).toString('hex')}`;
