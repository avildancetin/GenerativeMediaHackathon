/**
 * Mock backend: same interface as the real client, runs entirely on the device.
 * Lets the app be built and demoed before the backend exists. In-memory, resets on reload.
 *
 * Steered by keywords in the note field, the SAME keywords as the backend's mock mode
 * (backend/src/pipeline/mock.ts), so test notes behave the same after switching to the backend:
 *   category: "çukur"/"pothole", "kaldırım"/"sidewalk", "rögar"/"drain", "lamba"/"light",
 *             "tabela"/"sign", "ağaç"/"tree", "çöp"/"garbage", "bank"/"grafiti" (kent mobilyası)
 *   reject:   "selfie", "bulanık"/"blurry", "ekran görüntüsü"/"screenshot", "nsfw", "emin değil"/"unsure"
 * No category keyword → random category. A report merges into the nearest OPEN issue of the same
 * category within 40 m; otherwise it creates a new issue.
 */
import { categoryLabel, tr } from '@/i18n/tr';

import type {
  User,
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
import { emitLive } from '@/lib/live';

import { seedIssues } from './fixtures';
import { computePriority } from './priority';

const DEDUPE_RADIUS_M = 40;

const RATIONALES: Record<Severity, string> = {
  1: 'Görünümü etkiliyor, güvenlik riski yok.',
  2: 'Küçük bir sorun, insanlar ve araçlar için risk düşük.',
  3: 'Gelip geçenlerin konforunu belirgin şekilde etkiliyor.',
  4: 'Araçlara zarar verebilir ya da yayaların düşmesine yol açabilir.',
  5: 'İnsanlar ve araçlar için hemen tehlike oluşturuyor.',
};

const CATEGORY_KEYWORDS: [RegExp, CategoryId][] = [
  [/pothole|çukur|cukur|asphalt|asfalt/i, 'pothole'],
  [/sidewalk|pavement|kaldırım|kaldirim/i, 'sidewalk'],
  [/drain|flood|water|rögar|rogar|su baskın|su baskin|logar/i, 'drainage'],
  [/light|lamp|lamba|aydınlatma/i, 'streetlight'],
  [/sign|tabela|levha|işaret/i, 'road_sign'],
  [/tree|branch|ağaç|agac|dal\b/i, 'fallen_tree'],
  [/garbage|trash|rubbish|dump|çöp|cop\b/i, 'garbage'],
  // Graffiti counts as damaged municipal property (contract, 2026-11-28).
  [/graffiti|grafiti|vandal|bank|bench|oyun parkı|durak/i, 'public_property'],
];

const REJECT_KEYWORDS: [RegExp, RejectReason][] = [
  [/selfie/i, 'not_infrastructure'],
  [/blurry|bulanık|bulanik/i, 'blurry'],
  [/screenshot|ekran görüntüsü/i, 'not_a_real_photo'],
  [/nsfw/i, 'unsafe_content'],
  [/unsure|emin değil/i, 'low_confidence'],
];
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

function nearestOpenIssue(point: GeoPoint, category: CategoryId): { issue: Issue; meters: number } | null {
  let best: { issue: Issue; meters: number } | null = null;
  for (const issue of issues.values()) {
    if (issue.category !== category) continue;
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
  const category = forced?.category ?? pick(CATEGORY_KEYWORDS.map(([, id]) => id));
  const severity = pick<Severity>([2, 3, 3, 4, 4, 5]);
  return {
    isValid: true,
    imageQuality: Number(rand(0.7, 0.95).toFixed(2)),
    category,
    categoryConfidence: Number(rand(0.75, 0.97).toFixed(2)),
    severity,
    severityRationale: RATIONALES[severity],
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
  await sleep(rand(1600, 2400)); // roughly the real pipeline's latency
  const note = input.note ?? '';
  const now = new Date().toISOString();
  const rejectReason = REJECT_KEYWORDS.find(([re]) => re.test(note))?.[1];
  const category = CATEGORY_KEYWORDS.find(([re]) => re.test(note))?.[1] ?? pick(CATEGORY_KEYWORDS.map(([, id]) => id));
  const near = nearestOpenIssue(input.location, category);
  const nearest = near && near.meters <= DEDUPE_RADIUS_M ? near : null;
  const outcome: Report['verdict'] = rejectReason ? 'rejected' : nearest ? 'merged' : 'accepted';

  const base = {
    id: newId('rep'),
    createdAt: now,
    reporterId: input.reporterId,
    photoUrl: input.photoUri,
    photoStatus: 'public' as const,
    location: input.location,
    note: input.note,
  };

  if (outcome === 'rejected') {
    const report: Report = {
      ...base,
      verdict: 'rejected',
      analysis: fakeAnalysis({ category: 'other', rejectReason }),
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

  const analysis = fakeAnalysis({ category });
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
  if (mine.length >= 1) badges.push({ id: 'first_report', label: 'İlk bildirim', emoji: '📍', description: 'İlk bildirimini yaptın.' });
  if (accepted >= 5) badges.push({ id: 'watcher', label: 'Mahalle gözcüsü', emoji: '🔎', description: '5 yeni sorun bildirdin.' });
  if (merged >= 3) badges.push({ id: 'confirmer', label: 'Teyitçi', emoji: '✅', description: '3 mevcut sorunu teyit ettin.' });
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

  async listReports(reporterId) {
    return [...reports.values()].filter((r) => r.reporterId === reporterId).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  },

  async getIssues(query = {}) {
    await sleep(200);
    let list = [...issues.values()];
    if (query.status) {
      const wanted: readonly string[] = typeof query.status === 'string' ? [query.status] : query.status;
      list = list.filter((i) => wanted.includes(i.status));
    }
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

  async confirmIssue(issueId) {
    await sleep(500);
    const issue = issues.get(issueId);
    if (!issue) throw new Error(`Issue ${issueId} not found`);
    const updated = refreshPriority({ ...issue, reportCount: issue.reportCount + 1, updatedAt: new Date().toISOString() });
    issues.set(issueId, updated);
    emitLive({ type: 'issue.updated', change: 'merged', issue: updated });
    return updated;
  },

  async transcribe() {
    await sleep(900);
    return { text: 'Kaldırımın kenarında derin bir çukur var, akşamları çok tehlikeli oluyor.', durationSec: 4 };
  },

  // Phone login without SMS: the code is always MOCK_SMS_CODE and is handed back as devCode,
  // the same way the backend does when it has no SMS provider.
  async startPhoneLogin(phone) {
    await sleep(500);
    if (!/^\+905\d{9}$/.test(phone)) throw new Error('Geçerli bir cep telefonu numarası girin.');
    return { ok: true, resendInSec: 60, devCode: MOCK_SMS_CODE };
  },

  async verifyPhoneLogin({ phone, code }) {
    await sleep(600);
    if (code !== MOCK_SMS_CODE) throw new Error('Kod hatalı. Tekrar dene.');
    const existing = mockUsers.get(phone);
    const user: User = existing ?? { id: newId('usr'), email: '', phone, displayName: '', role: 'citizen', createdAt: new Date().toISOString() };
    mockUsers.set(phone, user);
    mockCurrent = phone;
    return { token: newId('tok'), expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(), user, ...(user.displayName ? {} : { needsName: true as const }) };
  },

  async updateName(displayName) {
    await sleep(300);
    const user = mockCurrent ? mockUsers.get(mockCurrent) : undefined;
    if (!user) throw new Error('Önce giriş yapın.');
    if (displayName.trim().length < 2) throw new Error('Adın en az 2 harf olmalı.');
    const next = { ...user, displayName: displayName.trim() };
    mockUsers.set(user.phone!, next);
    return { user: next };
  },

  async me() {
    throw new Error('mock: no server session');
  },

  async logout() {},

  async registerPush() {},

  async unregisterPush() {},
};

const MOCK_SMS_CODE = '123456';
const mockUsers = new Map<string, User>();
let mockCurrent: string | null = null;
