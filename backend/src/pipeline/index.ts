// Orchestrator: shrink + private upload → nearby candidates (free) → ONE vision call (verify, classify,
// severity, duplicate check) → (rejected? stop) → merge or create → priority → respond.
// Afterwards, in the background: privacy gate (NSFW + face/plate blur) → publish photo → fix preview.
// Every stage records ms, model and costUsd into report.pipeline.stages (judging evidence).
import { config } from '../config.ts';
import { publish } from '../events.ts';
import { computeStats } from '../stats.ts';
import { computePriority, newId, pointsFor } from '../rules.ts';
import { store } from '../store.ts';
import {
  type Analysis,
  type GeoPoint,
  type Issue,
  type PipelineStage,
  type RejectReason,
  type Report,
  type ReportVerdict,
  type SubmitReportResponse,
} from '../types.ts';
import { acceptedMessageTr, CATEGORY_TR, mergedMessageTr, REJECT_MESSAGE_TR } from '../tr.ts';
import { analyzeWithFal, type StageResult } from './analyze.ts';
import { nearbyCandidates, setPendingPhoto } from './dedupe.ts';
import { uploadToFal } from './fal.ts';
import { prepareImage } from './image.ts';
import { analyzeMock, savePrivateLocal } from './mock.ts';
import { schedulePrivacy } from './privacy.ts';
import { NOTE_TR } from '../tr.ts';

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

  // Shrunk to ~1024 px JPEG without EXIF, then stored PRIVATELY: this URL is only for the models.
  const photo = await prepareImage(input.bytes, input.mime, EXT[input.mime] ?? 'jpg');
  const privateUrl = await timed(stages, 'upload', async () => ({
    value:
      mode === 'fal'
        ? await uploadToFal(photo.bytes, photo.mime, `${id}.${photo.ext}`)
        : await savePrivateLocal(photo.bytes, photo.ext, id),
    ...(mode === 'fal' ? { model: 'fal storage' } : {}),
    note: `${photo.bytes.byteLength} B ${photo.mime}`,
  }));

  // Free geo prefilter before the call: their photos go into the same vision request.
  const open = await store.listIssues({ statuses: ['open', 'in_progress'] });
  const candidates = nearbyCandidates(open, input.location, mode === 'fal');

  const { analysis, dedupe } = await timed(stages, 'analyze', () =>
    mode === 'fal' ? analyzeWithFal(privateUrl, input.note, candidates) : analyzeMock(photo.bytes, input.note, candidates),
  );

  const finish = (verdict: ReportVerdict, issueId: string | null): Report => {
    const totalCostUsd = round6(stages.reduce((s, x) => s + (x.costUsd ?? 0), 0));
    return {
      id,
      createdAt: new Date(started).toISOString(),
      reporterId: input.reporterId,
      // Public photo only after the privacy gate (privacy.ts); a rejected photo is never published.
      photoUrl: '',
      photoStatus: verdict === 'rejected' ? 'withheld' : 'processing',
      location: input.location,
      ...(input.note ? { note: input.note } : {}),
      verdict,
      analysis,
      issueId,
      pipeline: { mode, totalMs: Date.now() - started, totalCostUsd, stages },
    };
  };

  if (!analysis.isValid) {
    stages.push({ stage: 'privacy', ms: 0, note: NOTE_TR.privacyRejected });
    const report = finish('rejected', null);
    await store.addReport(report);
    await announce(report, null);
    return { verdict: 'rejected', report, issue: null, message: REJECT_MESSAGE_TR[analysis.rejectReason ?? 'not_infrastructure'], pointsEarned: 0 };
  }

  // The decision is already made; lock only around "re-read → write", so concurrent reports of one
  // pothole cannot both write a stale copy of the same issue.
  const result = await store.withDedupeLock(async () => {
    const now = new Date().toISOString();
    const prioStart = Date.now();
    // Re-read: the issue may have changed (another merge, a status change) during the vision call.
    const fresh = dedupe.match ? await store.getIssue(dedupe.match.issue.id) : undefined;
    const target = fresh && (fresh.status === 'open' || fresh.status === 'in_progress') ? fresh : null;
    const issue = target
      ? mergeInto(target, id, input.location, analysis, now)
      : createIssue(id, input.location, analysis, now);
    stages.push({ stage: 'priority', ms: Date.now() - prioStart, note: String(issue.priorityScore) });

    const verdict: ReportVerdict = target ? 'merged' : 'accepted';
    const report = finish(verdict, issue.id);
    await store.commit(report, issue);
    return { verdict, report, issue };
  });
  const { verdict, report, issue } = result;

  // The report is saved: start the privacy check before anything else can fail, so its photo never
  // stays "processing" because announcing failed. Until the check publishes a cover, later reports
  // compare against the private photo.
  if (verdict === 'accepted') setPendingPhoto(issue.id, privateUrl);
  schedulePrivacy({ reportId: report.id, issueId: issue.id, newIssue: verdict === 'accepted', privateUrl, bytes: photo.bytes, ...(input.note ? { note: input.note } : {}) });
  // Live events are best effort: a failure here must not turn a saved report into a 502 (the app
  // would retry and create a duplicate).
  await announce(report, issue).catch((err) => console.warn(`[events] announce failed for ${report.id}: ${(err as Error).message}`));

  return {
    verdict,
    report,
    issue,
    message: verdict === 'merged' ? mergedMessageTr(issue.reportCount) : acceptedMessageTr(issue.category, issue.severity),
    pointsEarned: pointsFor(verdict),
  };
}

/** Push the finished report (full fal analysis + stages) to every connected dashboard / phone. */
async function announce(report: Report, issue: Issue | null) {
  publish({ type: 'report.created', report, issue });
  if (issue) publish({ type: 'issue.updated', change: report.verdict === 'merged' ? 'merged' : 'created', issue });
  publish({ type: 'stats.updated', stats: await computeStats() });
}

function createIssue(reportId: string, location: GeoPoint, a: Analysis, now: string): Issue {
  return {
    id: newId('iss'),
    category: a.category,
    status: 'open',
    location,
    severity: a.severity,
    reportCount: 1,
    ...computePriority({ severity: a.severity, reportCount: 1, category: a.category, createdAt: now }),
    title: CATEGORY_TR[a.category],
    description: a.description,
    coverPhotoUrl: '', // set by the privacy check (photo_ready)
    statusHistory: [{ from: null, to: 'open', at: now, by: null }],
    reportIds: [reportId],
    createdAt: now,
    updatedAt: now,
  };
}

function mergeInto(prev: Issue, reportId: string, at: GeoPoint, a: Analysis, now: string): Issue {
  const n = prev.reportCount;
  // A staff override wins over later reports; the AI's own maximum keeps updating in aiSeverity.
  const overridden = prev.aiSeverity !== undefined;
  const severity = (overridden ? prev.severity : Math.max(prev.severity, a.severity)) as Issue['severity'];
  const reportCount = n + 1;
  return {
    ...prev,
    // Running mean of all merged report locations.
    location: {
      lat: (prev.location.lat * n + at.lat) / reportCount,
      lng: (prev.location.lng * n + at.lng) / reportCount,
    },
    severity,
    ...(overridden ? { aiSeverity: Math.max(prev.aiSeverity!, a.severity) as Issue['severity'] } : {}),
    reportCount,
    // A more severe report also brings the better description.
    description: a.severity > prev.severity ? a.description : prev.description,
    reportIds: [...prev.reportIds, reportId],
    updatedAt: now,
    ...computePriority({ severity, reportCount, category: prev.category, createdAt: prev.createdAt }),
  };
}

