/**
 * Mock backend: same interface as the real client, runs entirely on the device.
 * Lets the app be built and demoed before the backend exists. In-memory, resets on reload.
 *
 * Steer the outcome of a test report from the note field:
 *   "#red"       → rejected
 *   "#birlestir" → merged into the nearest open issue
 * Otherwise: an open issue within 40 m → merged, else ~85 % accepted / 15 % rejected.
 */
import { categoryLabel, tr } from '@/i18n/tr';

import type {
  Analysis,
  Api,
  Badge,
  CategoryId,
  GeoPoint,
  Issue,
  NewReport,
  RejectReason,
  Report,
  ReporterProfile,
  Severity,
  SubmitReportResponse,
} from '../types';
import { seedIssues } from './fixtures';
import { computePriority } from './priority';

const DEDUPE_RADIUS_M = 40;
const POINTS = { accepted: 10, merged: 5, rejected: 0 } as const;

const issues = new Map<string, Issue>(seedIssues().map((i) => [i.id, i]));
const reports = new Map<string, Report>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const newId = (prefix: string) => `${prefix}_${Math.random().toString(16).slice(2, 12)}`;

function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

function nearestOpenIssue(point: GeoPoint): { issue: Issue; meters: number } | null {
  let best: { issue: Issue; meters: number } | null = null;
  for (const issue of issues.values()) {
    if (issue.status === 'resolved' || issue.status === 'dismissed') continue;
    const meters = distanceMeters(point, issue.location);
    if (!best || meters < best.meters) best = { issue, meters };
  }
  return best;
}

function fakeAnalysis(forced?: { category: CategoryId; rejectReason?: RejectReason }): Analysis {
  if (forced?.rejectReason) {
    return {
      isValid: false,
      rejectReason: forced.rejectReason,
      imageQuality: forced.rejectReason === 'blurry' ? 0.2 : 0.8,
      category: 'other',
      categoryConfidence: 0.2,
      severity: 1,
      severityRationale: '',
      description: 'Fotoğrafta altyapı sorunu tespit edilemedi.',
    };
  }
  const category = forced?.category ?? pick<CategoryId>(['pothole', 'pothole', 'sidewalk', 'drainage', 'streetlight', 'road_sign']);
  const severity = pick<Severity>([2, 3, 3, 4, 4, 5]);
  return {
    isValid: true,
    imageQuality: Number(rand(0.7, 0.95).toFixed(2)),
    category,
    categoryConfidence: Number(rand(0.75, 0.97).toFixed(2)),
    severity,
    severityRationale: `Örnek değerlendirme: ${tr.severity[severity].toLowerCase()} seviyede bir sorun.`,
    description: `${categoryLabel(category)} (örnek veri).`,
  };
}

function fakePipeline(stages: string[]): Report['pipeline'] {
  const timings = stages.map((stage) => ({
    stage,
    ms: Math.round(stage === 'analyze' ? rand(900, 1500) : stage === 'dedupe' ? rand(400, 800) : rand(150, 400)),
    model: stage === 'analyze' || stage === 'dedupe' ? 'mock' : undefined,
    costUsd: stage === 'analyze' || stage === 'dedupe' ? 0.0006 : undefined,
  }));
  return {
    mode: 'mock',
    totalMs: timings.reduce((s, t) => s + t.ms, 0),
    totalCostUsd: timings.reduce((s, t) => s + (t.costUsd ?? 0), 0),
    stages: timings,
  };
}

function refreshPriority(issue: Issue): Issue {
  const { score, breakdown } = computePriority(issue);
  return { ...issue, priorityScore: score, priorityBreakdown: breakdown };
}

async function submitReport(input: NewReport): Promise<SubmitReportResponse> {
  await sleep(rand(1600, 2400)); // feels like the real pipeline
  const note = input.note?.toLowerCase() ?? '';
  const now = new Date().toISOString();
  const nearest = nearestOpenIssue(input.location);

  const withinRadius = nearest !== null && nearest.meters <= DEDUPE_RADIUS_M;
  const outcome: Report['verdict'] = note.includes('#red')
    ? 'rejected'
    : note.includes('#birlestir') || withinRadius
      ? 'merged'
      : Math.random() < 0.15
        ? 'rejected'
        : 'accepted';

  const base = {
    id: newId('rep'),
    createdAt: now,
    reporterId: input.reporterId,
    photoUrl: input.photoUri,
    location: input.location,
    note: input.note,
  };

  if (outcome === 'rejected' || (outcome === 'merged' && !nearest)) {
    const report: Report = {
      ...base,
      verdict: 'rejected',
      analysis: fakeAnalysis({ category: 'other', rejectReason: pick<RejectReason>(['blurry', 'not_infrastructure']) }),
      issueId: null,
      pipeline: fakePipeline(['upload', 'analyze']),
    };
    reports.set(report.id, report);
    return { verdict: 'rejected', report, issue: null, message: tr.verdict.rejected, pointsEarned: POINTS.rejected };
  }

  if (outcome === 'merged' && nearest) {
    const analysis = fakeAnalysis({ category: nearest.issue.category });
    const report: Report = {
      ...base,
      verdict: 'merged',
      analysis,
      issueId: nearest.issue.id,
      pipeline: fakePipeline(['upload', 'analyze', 'dedupe', 'priority']),
    };
    const issue = refreshPriority({
      ...nearest.issue,
      reportCount: nearest.issue.reportCount + 1,
      severity: Math.max(nearest.issue.severity, analysis.severity) as Severity,
      reportIds: [...nearest.issue.reportIds, report.id],
      updatedAt: now,
    });
    reports.set(report.id, report);
    issues.set(issue.id, issue);
    return {
      verdict: 'merged',
      report,
      issue,
      message: `${issue.reportCount - 1} kişi bu sorunu daha önce bildirdi. Bildiriminiz önceliği artırdı.`,
      pointsEarned: POINTS.merged,
    };
  }

  const analysis = fakeAnalysis();
  const report: Report = {
    ...base,
    verdict: 'accepted',
    analysis,
    issueId: newId('iss'),
    pipeline: fakePipeline(['upload', 'analyze', 'dedupe', 'priority']),
  };
  const issue = refreshPriority({
    id: report.issueId!,
    category: analysis.category,
    status: 'open',
    location: input.location,
    severity: analysis.severity,
    reportCount: 1,
    priorityScore: 0,
    priorityBreakdown: { severity: 0, reports: 0, category: 0, age: 0 },
    title: categoryLabel(analysis.category),
    description: analysis.description,
    coverPhotoUrl: input.photoUri,
    reportIds: [report.id],
    createdAt: now,
    updatedAt: now,
  });
  reports.set(report.id, report);
  issues.set(issue.id, issue);
  return { verdict: 'accepted', report, issue, message: tr.verdict.accepted, pointsEarned: POINTS.accepted };
}

function profile(reporterId: string): ReporterProfile {
  const mine = [...reports.values()].filter((r) => r.reporterId === reporterId);
  const accepted = mine.filter((r) => r.verdict === 'accepted').length;
  const merged = mine.filter((r) => r.verdict === 'merged').length;
  const badges: Badge[] = [];
  if (mine.length >= 1) badges.push({ id: 'first_report', label: 'İlk bildirim', emoji: '📍', description: 'İlk bildiriminizi yaptınız.' });
  if (accepted >= 5) badges.push({ id: 'watcher', label: 'Mahalle gözcüsü', emoji: '🔎', description: '5 yeni sorun bildirdiniz.' });
  if (merged >= 3) badges.push({ id: 'confirmer', label: 'Teyitçi', emoji: '✅', description: '3 mevcut sorunu teyit ettiniz.' });
  return {
    reporterId,
    points: accepted * POINTS.accepted + merged * POINTS.merged,
    reportsSubmitted: mine.length,
    reportsAccepted: accepted,
    reportsMerged: merged,
    issuesResolved: 0,
    badges,
  };
}

export const mockApi: Api = {
  mode: 'mock',

  async health() {
    return { ok: true, pipelineMode: 'mock', models: { analyze: 'mock', dedupe: 'mock' } };
  },

  submitReport,

  async getReport(id) {
    const report = reports.get(id);
    if (!report) throw new Error(`Report ${id} not found`);
    return report;
  },

  async getIssues(query = {}) {
    await sleep(200);
    let list = [...issues.values()];
    if (query.status) list = list.filter((i) => i.status === query.status);
    if (query.category) list = list.filter((i) => i.category === query.category);
    if (query.near) {
      const { near, radius = 2000 } = query;
      list = list.filter((i) => distanceMeters(near, i.location) <= radius);
    }
    list.sort((a, b) => b.priorityScore - a.priorityScore);
    return query.limit ? list.slice(0, query.limit) : list;
  },

  async getIssue(id) {
    await sleep(150);
    const issue = issues.get(id);
    if (!issue) throw new Error(`Issue ${id} not found`);
    return { issue, reports: issue.reportIds.flatMap((rid) => reports.get(rid) ?? []) };
  },

  async getReporter(reporterId) {
    return profile(reporterId);
  },
};
