// In-memory fixture backend. Generates contract-shaped data around the contract example, supports
// PATCH, and (optionally) simulates new reports arriving so polling can be tested without a backend.

import {
  CATEGORY_IDS,
  computePriority,
  type CategoryId,
  type Issue,
  type IssueDetail,
  type IssueStatus,
  type RejectReason,
  type Report,
  type Severity,
  type Stats,
} from '../types/contract';
import { placeholderPhoto } from '../lib/placeholder';
import { CATEGORY_LABELS } from '../lib/labels';
import { exampleIssue, exampleReport } from './contractExample';
import type { DismissReason, ProposedIssueFields, ResolutionNotice } from '../types/proposed';

/** Who changes statuses in fixture mode (the real backend records the logged-in staff member). */
const FIXTURE_STAFF = { id: 'usr_fixture_staff', displayName: 'Belediye Personeli (test)' };

// Neighbourhood centres around the contract example (Şişli / Beşiktaş, Istanbul).
const AREAS: [number, number][] = [
  [41.0672, 28.9962], // Mecidiyeköy
  [41.0748, 29.0118], // Esentepe
  [41.0681, 29.0105], // Gayrettepe
  [41.0805, 29.0112], // Levent
  [41.0432, 29.0058], // Beşiktaş
  [41.0515, 28.9935], // Nişantaşı
  [41.0601, 29.0003], // Fulya
  [41.0790, 29.0330], // Etiler
  [41.0560, 29.0120], // Balmumcu
];

const CATEGORY_MIX: [CategoryId, number][] = [
  ['pothole', 28], ['sidewalk', 18], ['streetlight', 12], ['drainage', 9], ['garbage', 11],
  ['road_sign', 8], ['fallen_tree', 4], ['public_property', 12], ['other', 3],
];
const SEVERITY_BIAS: Record<CategoryId, number> = {
  pothole: 3.4, sidewalk: 2.9, drainage: 3.5, streetlight: 2.8, road_sign: 2.6,
  fallen_tree: 4.2, garbage: 2.2, other: 2, public_property: 3,
};
const DESCRIPTIONS: Record<CategoryId, [string, string][]> = {
  pothole: [
    ['İki şeritli yolun sağ şeridinde büyük çukur.', 'Lastiğe zarar verecek derinlikte, araçların geçiş hattında.'],
    ['Kavşak yakınında sığ çukur kümesi.', 'Sığ ama yayılıyor; araçlar etrafından dolanıyor.'],
    ['Yaya geçidinin kenarında çukur.', 'Kenarı geçide doğru dağılıyor, yayalar için takılma riski.'],
  ],
  sidewalk: [
    ['Kalabalık kaldırımda kalkmış parke taşı.', 'Yaklaşık 4 cm basamak oluşmuş, yayalar için takılma riski.'],
    ['Otobüs durağının yanında eksik parke taşları.', 'Otobüs bekleyenlerin durduğu yerde açık boşluk.'],
  ],
  drainage: [
    ['Tıkalı yağmur suyu ızgarası, su birikmiş.', 'Yağmurdan sonra su şeridin yarısını kaplıyor.'],
    ['Yol kenarında kırık rögar kapağı.', 'Kapak çatlak ve kısmen çökmüş; tekerlek takılabilir.'],
  ],
  streetlight: [
    ['Yaya geçidinin üstündeki sokak lambası yanmıyor.', 'Geçit geceleri karanlık, sürücüler için görüş düşük.'],
    ['Eğilmiş aydınlatma direği, servis kapağı açık.', 'Açık kapak çocuk boyu hizasında.'],
  ],
  road_sign: [
    ['DUR levhası eğilmiş, trafiğe ters dönmüş.', 'Yaklaşan sürücüler levhayı göremiyor.'],
    ['Sokak isim tabelası direğinden düşmüş.', 'Güvenlik etkisi yok, sadece yön bulma.'],
  ],
  fallen_tree: [
    ['Devrilen ağaç dalı kaldırımı kapatıyor.', 'Yayalar geçmek için yola inmek zorunda.'],
  ],
  garbage: [
    ['Kaldırıma inşaat molozu dökülmüş.', 'Kaldırımın yarısını kapatıyor.'],
    ['Köşede taşan konteynerler ve açık poşetler.', 'Hijyen sorunu, acil tehlike yok.'],
  ],
  other: [['Yol kenarında hasarlı babası (bollard).', 'Babası sallanıyor ama ayakta.']],
  public_property: [
    ['Parkta arkalığı kırık, çivileri açıkta bir bank.', 'Açıktaki çiviler ve kıymıklı tahta oturanları yaralayabilir.'],
    ['Çocuk parkında zinciri kopmuş salıncak.', 'Çocukların kullanımına açık; düşme riski var.'],
    ['Otobüs durağının kırık cam paneli.', 'Cam parçaları bekleme alanına dağılmış.'],
    ['Alt geçit duvarına sprey boyayla grafiti yapılmış.', 'Görsel hasar, güvenliğe etkisi yok.'],
  ],
};
const NOTES = [undefined, undefined, undefined, 'Haftalardır böyle', 'Geceleri çok tehlikeli', 'Okul kapısının hemen önünde', 'Her yağmurda daha da kötüleşiyor'];
const REJECT_REASONS: RejectReason[] = ['not_infrastructure', 'blurry', 'not_a_real_photo', 'low_confidence'];

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r = rng(42);
const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
const between = (lo: number, hi: number) => lo + r() * (hi - lo);
function weighted<T>(pairs: [T, number][]): T {
  let x = r() * pairs.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of pairs) if ((x -= w) <= 0) return v;
  return pairs[pairs.length - 1][0];
}
let idCounter = 0;
const newId = (prefix: string) => `${prefix}_${(0x1a2b3c + ++idCounter * 7919).toString(16).padStart(10, '0')}`;

const issues = new Map<string, Issue & ProposedIssueFields>();
const reports = new Map<string, Report>();

function makeReport(issue: Issue, at: number, merged: boolean, seed: number): Report {
  const [description, severityRationale] = pick(DESCRIPTIONS[issue.category]);
  const upload = Math.round(between(300, 600));
  const analyze = Math.round(between(1100, 1900));
  const analyzeCost = +between(0.0006, 0.0009).toFixed(4);
  const stages: Report['pipeline']['stages'] = [
    { stage: 'upload', ms: upload },
    { stage: 'analyze', ms: analyze, model: 'google/gemini-2.5-flash', costUsd: analyzeCost, note: `${issue.category}, severity ${issue.severity}` },
  ];
  if (merged) {
    stages.push({ stage: 'dedupe', ms: Math.round(between(600, 900)), model: 'google/gemini-2.5-flash', costUsd: 0.0006, note: `matched ${issue.id} (${Math.round(between(3, 35))} m)` });
  }
  stages.push({ stage: 'priority', ms: 1 });
  const report: Report = {
    id: newId('rep'),
    createdAt: new Date(at).toISOString(),
    reporterId: `dev_${Math.floor(r() * 0xffff).toString(16)}`,
    photoUrl: placeholderPhoto(issue.category, seed),
    location: { lat: issue.location.lat + between(-0.0002, 0.0002), lng: issue.location.lng + between(-0.0002, 0.0002) },
    note: pick(NOTES),
    verdict: merged ? 'merged' : 'accepted',
    analysis: {
      isValid: true,
      imageQuality: +between(0.62, 0.97).toFixed(2),
      category: issue.category,
      categoryConfidence: +between(0.72, 0.98).toFixed(2),
      severity: issue.severity,
      severityRationale,
      description,
    },
    issueId: issue.id,
    pipeline: {
      mode: 'mock',
      totalMs: stages.reduce((s, x) => s + x.ms, 0),
      totalCostUsd: +stages.reduce((s, x) => s + (x.costUsd ?? 0), 0).toFixed(4),
      stages,
    },
  };
  reports.set(report.id, report);
  return report;
}

function refreshPriority(issue: Issue) {
  Object.assign(issue, computePriority(issue.severity, issue.reportCount, issue.category, issue.createdAt));
}

function createIssue(at: number, location?: { lat: number; lng: number }): Issue {
  const category = weighted(CATEGORY_MIX);
  const severity = Math.max(1, Math.min(5, Math.round(SEVERITY_BIAS[category] + between(-1.3, 1.3)))) as Severity;
  const area = pick(AREAS);
  const issue: Issue = {
    id: newId('iss'),
    category,
    status: 'open',
    location: location ?? { lat: area[0] + between(-0.004, 0.004), lng: area[1] + between(-0.005, 0.005) },
    severity,
    reportCount: 0,
    priorityScore: 0,
    priorityBreakdown: { severity: 0, reports: 0, category: 0, age: 0 },
    title: CATEGORY_LABELS[category],
    description: '',
    coverPhotoUrl: '',
    statusHistory: [{ from: null, to: 'open', at: new Date(at).toISOString(), by: null }],
    reportIds: [],
    createdAt: new Date(at).toISOString(),
    updatedAt: new Date(at).toISOString(),
  };
  issues.set(issue.id, issue);
  const first = makeReport(issue, at, false, idCounter);
  issue.reportIds.push(first.id);
  issue.reportCount = 1;
  issue.description = first.analysis.description;
  issue.coverPhotoUrl = first.photoUrl;
  refreshPriority(issue);
  return issue;
}

function addMergedReport(issue: Issue, at: number) {
  const rep = makeReport(issue, at, true, idCounter);
  issue.reportIds.push(rep.id);
  issue.reportCount += 1;
  issue.updatedAt = rep.createdAt;
  refreshPriority(issue);
}

const rejected: Report[] = [];
function addRejected(at: number) {
  const reason = pick(REJECT_REASONS);
  const stages = [
    { stage: 'upload', ms: Math.round(between(300, 600)) },
    { stage: 'analyze', ms: Math.round(between(1000, 1700)), model: 'google/gemini-2.5-flash', costUsd: 0.0007, note: `rejected: ${reason}` },
  ];
  rejected.push({
    id: newId('rep'),
    createdAt: new Date(at).toISOString(),
    reporterId: 'anonymous',
    photoUrl: '',
    location: { lat: AREAS[0][0], lng: AREAS[0][1] },
    verdict: 'rejected',
    analysis: { isValid: false, rejectReason: reason, imageQuality: 0.5, category: 'other', categoryConfidence: 0.2, severity: 1, severityRationale: '', description: '' },
    issueId: null,
    pipeline: { mode: 'mock', totalMs: stages.reduce((s, x) => s + x.ms, 0), totalCostUsd: 0.0007, stages },
  });
}

function seed() {
  const now = Date.now();
  // The contract example, with its 6 earlier reports generated around it.
  const ex: Issue = { ...exampleIssue, reportIds: [], reportCount: 0 };
  issues.set(ex.id, ex);
  const created = Date.parse(ex.createdAt);
  for (let i = 0; i < 6; i++) {
    const rep = makeReport(ex, created + i * 12 * 3_600_000, i > 0, i);
    ex.reportIds.push(rep.id);
  }
  reports.set(exampleReport.id, exampleReport);
  ex.reportIds.push(exampleReport.id);
  ex.reportCount = ex.reportIds.length;
  ex.coverPhotoUrl = exampleIssue.coverPhotoUrl;

  for (let i = 0; i < 55; i++) {
    const age = Math.pow(r(), 1.5) * 30 * 86_400_000;
    const createdAt = now - age;
    const issue = createIssue(createdAt);
    const extra = Math.round(Math.pow(r(), 2.3) * 14);
    for (let k = 0; k < extra; k++) addMergedReport(issue, createdAt + r() * age);
    const roll = r();
    issue.status = roll < 0.6 ? 'open' : roll < 0.8 ? 'in_progress' : roll < 0.94 ? 'resolved' : 'dismissed';
    if (issue.status === 'resolved') issue.resolvedAt = new Date(createdAt + r() * age).toISOString();
    if (issue.status !== 'open') {
      const at = issue.resolvedAt ?? new Date(createdAt + r() * age).toISOString();
      issue.statusHistory.push({ from: 'open', to: issue.status, at, by: FIXTURE_STAFF });
    }
  }
  for (let i = 0; i < 24; i++) addRejected(now - r() * 30 * 86_400_000);
}
seed();

/** Every ~15 s a new report arrives: usually merged into an open issue, sometimes a new issue. */
let simulating = false;
export function startFixtureSimulation(intervalMs = 15_000) {
  if (simulating) return;
  simulating = true;
  setInterval(() => {
    const now = Date.now();
    const open = [...issues.values()].filter((i) => i.status === 'open');
    const roll = r();
    if (roll < 0.15) addRejected(now);
    else if (roll < 0.5 || open.length === 0) createIssue(now);
    else addMergedReport(pick(open), now);
  }, intervalMs);
}

const clone = <T,>(x: T): T => structuredClone(x);

// Proposed resolution notices (types/proposed.ts), kept in memory for the fixture backend.
const notices = new Map<string, ResolutionNotice>();

export const fixtureApi = {
  async listIssues(): Promise<Issue[]> {
    return clone([...issues.values()].sort((a, b) => b.priorityScore - a.priorityScore));
  },
  async getIssue(id: string): Promise<IssueDetail> {
    const issue = issues.get(id);
    if (!issue) throw new Error(`Issue ${id} not found`);
    return clone({ issue, reports: issue.reportIds.map((rid) => reports.get(rid)).filter((x): x is Report => !!x) });
  },
  async patchIssue(id: string, status: IssueStatus): Promise<Issue> {
    const issue = issues.get(id);
    if (!issue) throw new Error(`Issue ${id} not found`);
    if (issue.status === status) return clone(issue); // same as the backend: no-op, no history entry
    issue.statusHistory.push({ from: issue.status, to: status, at: new Date().toISOString(), by: FIXTURE_STAFF });
    issue.status = status;
    issue.updatedAt = new Date().toISOString();
    if (status === 'resolved') issue.resolvedAt = issue.updatedAt;
    else delete issue.resolvedAt;
    if (status !== 'dismissed') delete issue.dismissReason;
    return clone(issue);
  },
  supportsStaffOverrides: true,
  async setSeverity(id: string, severity: Severity | null): Promise<Issue> {
    const issue = issues.get(id);
    if (!issue) throw new Error(`Issue ${id} not found`);
    if (severity == null) {
      if (issue.aiSeverity) issue.severity = issue.aiSeverity;
      delete issue.aiSeverity;
    } else {
      if (!issue.aiSeverity) issue.aiSeverity = issue.severity;
      issue.severity = severity;
      if (issue.aiSeverity === severity) delete issue.aiSeverity;
    }
    issue.updatedAt = new Date().toISOString();
    refreshPriority(issue);
    return clone(issue);
  },
  async dismissIssue(id: string, reason: DismissReason): Promise<Issue> {
    const updated = await fixtureApi.patchIssue(id, 'dismissed');
    const issue = issues.get(id)!;
    issue.dismissReason = reason;
    return { ...updated, dismissReason: reason } as Issue;
  },
  supportsResolutionNotice: true,
  async getResolutionNotice(id: string): Promise<ResolutionNotice | null> {
    return clone(notices.get(id) ?? null);
  },
  async sendResolutionNotice(id: string, photo: File, message: string): Promise<ResolutionNotice> {
    const issue = issues.get(id);
    if (!issue) throw new Error(`Issue ${id} not found`);
    if (!photo.type.startsWith('image/')) throw new Error('Photo must be an image');
    const reporters = new Set(
      issue.reportIds.map((rid) => reports.get(rid)?.reporterId).filter((x): x is string => !!x && x !== 'anonymous'),
    );
    const notice: ResolutionNotice = {
      issueId: id,
      photoUrl: URL.createObjectURL(photo),
      message,
      recipients: reporters.size,
      sentAt: new Date().toISOString(),
    };
    notices.set(id, notice);
    return clone(notice);
  },
  async getStats(): Promise<Stats> {
    const all = [...issues.values()];
    const valid = [...reports.values()];
    const everything = [...valid, ...rejected];
    const ms = everything.map((x) => x.pipeline.totalMs).sort((a, b) => a - b);
    const totalCostUsd = everything.reduce((s, x) => s + x.pipeline.totalCostUsd, 0);
    const byCategory: Stats['byCategory'] = {};
    for (const c of CATEGORY_IDS) byCategory[c] = all.filter((i) => i.category === c).length;
    return {
      issues: {
        open: all.filter((i) => i.status === 'open').length,
        in_progress: all.filter((i) => i.status === 'in_progress').length,
        resolved: all.filter((i) => i.status === 'resolved').length,
        dismissed: all.filter((i) => i.status === 'dismissed').length,
      },
      reports: {
        total: everything.length,
        accepted: valid.filter((x) => x.verdict === 'accepted').length,
        merged: valid.filter((x) => x.verdict === 'merged').length,
        rejected: rejected.length,
      },
      byCategory,
      pipeline: {
        avgMs: Math.round(ms.reduce((s, x) => s + x, 0) / Math.max(1, ms.length)),
        p95Ms: ms[Math.floor(ms.length * 0.95)] ?? 0,
        totalCostUsd: +totalCostUsd.toFixed(4),
        avgCostUsd: +(totalCostUsd / Math.max(1, everything.length)).toFixed(5),
      },
    };
  },
};
