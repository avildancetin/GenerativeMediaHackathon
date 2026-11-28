import type { CategoryId, PriorityBreakdown, Severity } from '../types';

/** Category weights from docs/API_CONTRACT.md. */
const CATEGORY_WEIGHT: Record<CategoryId, number> = {
  pothole: 1.0,
  drainage: 0.9,
  fallen_tree: 0.9,
  sidewalk: 0.8,
  road_sign: 0.8,
  streetlight: 0.7,
  garbage: 0.5,
  other: 0.4,
  public_property: 0.6,
  graffiti: 0.3,
};

/** Same formula as the backend (docs/API_CONTRACT.md → Priority score). Mock mode only. */
export function computePriority(input: {
  severity: Severity;
  reportCount: number;
  category: CategoryId;
  createdAt: string;
  now?: Date;
}): { score: number; breakdown: PriorityBreakdown } {
  const now = input.now ?? new Date();
  const days = Math.max(0, (now.getTime() - new Date(input.createdAt).getTime()) / 86_400_000);
  const breakdown: PriorityBreakdown = {
    severity: ((input.severity - 1) / 4) * 50,
    reports: Math.min(25, Math.log10(Math.max(1, input.reportCount)) * 25),
    category: CATEGORY_WEIGHT[input.category] * 15,
    age: Math.min(10, days),
  };
  const total = breakdown.severity + breakdown.reports + breakdown.category + breakdown.age;
  return { score: Math.min(100, Math.round(total)), breakdown };
}
