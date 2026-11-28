// Orchestrator: upload → analyze → (rejected? stop) → dedupe → priority → respond → fix preview.
// Every stage records ms, model and costUsd into report.pipeline.stages (judging evidence).
import { config } from '../config.ts';
import { publish } from '../events.ts';
import { computeStats } from '../stats.ts';
import { computePriority, newId, pointsFor } from '../rules.ts';
import { store, withLock } from '../store.ts';
import {
  CATEGORY_LABELS,
  type Analysis,
  type GeoPoint,
  type Issue,
  type PipelineStage,
  type RejectReason,
  type Report,
  type ReportVerdict,
  type SubmitReportResponse,
} from '../types.ts';
import { analyzeWithFal, type StageResult } from './analyze.ts';
import { dedupeWithFal, geoCandidates, type DedupeDecision } from './dedupe.ts';
import { uploadToFal } from './fal.ts';
import { scheduleFixPreview } from './fixPreview.ts';
import { analyzeMock, dedupeMock, uploadLocal } from './mock.ts';

export interface ReportInput {
  bytes: Uint8Array;
  mime: string;
  location: GeoPoint;
  reporterId: string;
  note?: string;
}

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};
export const ACCEPTED_MIME = Object.keys(EXT);

async function timed<T>(
  stages: PipelineStage[],
  stage: PipelineStage['stage'],
  fn: () => Promise<StageResult<T>>,
): Promise<T> {
  const started = Date.now();
  const res = await fn();
  stages.push({
    stage,
    ms: Date.now() - started,
    ...(res.model ? { model: res.model } : {}),
    ...(res.costUsd !== undefined ? { costUsd: round6(res.costUsd) } : {}),
    ...(res.note ? { note: res.note } : {}),
  });
  return res.value;
}

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

export async function submitReport(input: ReportInput): Promise<SubmitReportResponse> {
  const started = Date.now();
  const mode = config.mode;
  const id = newId('rep');
  const stages: PipelineStage[] = [];
  const ext = EXT[input.mime] ?? 'jpg';

  const photoUrl = await timed(stages, 'upload', async () => ({
    value:
      mode === 'fal'
        ? await uploadToFal(input.bytes, input.mime, `${id}.${ext}`)
        : await uploadLocal(input.bytes, ext, id),
    ...(mode === 'fal' ? { model: 'fal storage' } : {}),
  }));

  const analysis = await timed(stages, 'analyze', () =>
    mode === 'fal' ? analyzeWithFal(photoUrl, input.note) : analyzeMock(input.bytes, input.note),
  );

  const finish = (verdict: ReportVerdict, issueId: string | null): Report => {
    const totalCostUsd = round6(stages.reduce((s, x) => s + (x.costUsd ?? 0), 0));
    return {
      id,
      createdAt: new Date(started).toISOString(),
      reporterId: input.reporterId,
      photoUrl,
      location: input.location,
      ...(input.note ? { note: input.note } : {}),
      verdict,
      analysis,
      issueId,
      pipeline: { mode, totalMs: Date.now() - started, totalCostUsd, stages },
    };
  };

  if (!analysis.isValid) {
    const report = finish('rejected', null);
    store.addReport(report);
    announce(report, null);
    return { verdict: 'rejected', report, issue: null, message: rejectMessage(analysis.rejectReason), pointsEarned: 0 };
  }

  // Lock from "look for neighbours" to "write", so concurrent reports of one pothole merge.
  return withLock(async () => {
    const candidates = geoCandidates(store.listIssues(), analysis.category, input.location);
    const decision: DedupeDecision = await timed(stages, 'dedupe', () =>
      mode === 'fal' ? dedupeWithFal(photoUrl, candidates) : dedupeMock(candidates),
    );

    const now = new Date().toISOString();
    const prioStart = Date.now();
    const issue = decision.match
      ? mergeInto(decision.match.issue, id, input.location, analysis, now)
      : createIssue(id, photoUrl, input.location, analysis, now);
    stages.push({ stage: 'priority', ms: Date.now() - prioStart, note: String(issue.priorityScore) });

    const verdict: ReportVerdict = decision.match ? 'merged' : 'accepted';
    const report = finish(verdict, issue.id);
    store.commit(report, issue);
    announce(report, issue);
    if (verdict === 'accepted') scheduleFixPreview(issue, report.id);

    return {
      verdict,
      report,
      issue,
      message: verdict === 'merged' ? mergedMessage(issue.reportCount) : acceptedMessage(issue),
      pointsEarned: pointsFor(verdict),
    };
  });
}

/** Push the finished report (full fal analysis + stages) to every connected dashboard / phone. */
function announce(report: Report, issue: Issue | null) {
  publish({ type: 'report.created', report, issue });
  if (issue) publish({ type: 'issue.updated', change: report.verdict === 'merged' ? 'merged' : 'created', issue });
  publish({ type: 'stats.updated', stats: computeStats() });
}

function createIssue(reportId: string, photoUrl: string, location: GeoPoint, a: Analysis, now: string): Issue {
  return {
    id: newId('iss'),
    category: a.category,
    status: 'open',
    location,
    severity: a.severity,
    reportCount: 1,
    ...computePriority({ severity: a.severity, reportCount: 1, category: a.category, createdAt: now }),
    title: CATEGORY_LABELS[a.category],
    description: a.description,
    coverPhotoUrl: photoUrl,
    reportIds: [reportId],
    createdAt: now,
    updatedAt: now,
  };
}

function mergeInto(prev: Issue, reportId: string, at: GeoPoint, a: Analysis, now: string): Issue {
  const n = prev.reportCount;
  const severity = Math.max(prev.severity, a.severity) as Issue['severity'];
  const reportCount = n + 1;
  return {
    ...prev,
    // Running mean of all merged report locations.
    location: {
      lat: (prev.location.lat * n + at.lat) / reportCount,
      lng: (prev.location.lng * n + at.lng) / reportCount,
    },
    severity,
    reportCount,
    // A more severe report also brings the better description.
    description: a.severity > prev.severity ? a.description : prev.description,
    reportIds: [...prev.reportIds, reportId],
    updatedAt: now,
    ...computePriority({ severity, reportCount, category: prev.category, createdAt: prev.createdAt }),
  };
}

function acceptedMessage(issue: Issue): string {
  const what = CATEGORY_LABELS[issue.category].toLowerCase();
  return issue.severity >= 4
    ? `Thanks! We flagged this ${what} as urgent and sent it to the city.`
    : `Thanks! Your report of a ${what} is now on the city's list.`;
}

function mergedMessage(reportCount: number): string {
  const others = reportCount - 1;
  return `Thanks! ${others} ${others === 1 ? 'neighbour' : 'neighbours'} reported this too. You raised its priority.`;
}

const REJECT_MESSAGES: Record<RejectReason, string> = {
  not_infrastructure: "We couldn't see a street problem in this photo. Try again closer, in daylight.",
  blurry: 'The photo is too blurry or dark to check. Hold still and try again in better light.',
  unsafe_content: "This photo can't be shown on a public map. Please photograph only the street problem.",
  not_a_real_photo: 'This looks like a screenshot or a picture of a screen. Please take a photo on the spot.',
  low_confidence: "We couldn't tell what the problem is. Try a clearer photo, or add a short note.",
};
const rejectMessage = (r?: RejectReason) => REJECT_MESSAGES[r ?? 'not_infrastructure'];
