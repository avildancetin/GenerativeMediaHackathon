import { useState, type ReactNode } from 'react';
import { PRIORITY_MAX, type Issue, type IssueDetail, type IssueStatus, type Report } from '../types/contract';
import { CATEGORY_LABELS, REJECT_REASON_LABELS } from '../lib/labels';
import { formatAgo, formatDateTime, formatMs, formatUsd } from '../lib/format';
import { ConfidenceMeter, Photo, SeverityBadge, StatusBadge } from './badges';

const STATUS_ACTIONS: { to: IssueStatus; label: string; from: IssueStatus[]; style: string }[] = [
  { to: 'in_progress', label: 'Start work', from: ['open'], style: 'bg-accent text-white border-accent hover:brightness-110' },
  { to: 'resolved', label: 'Mark resolved', from: ['open', 'in_progress'], style: 'bg-ok text-white border-ok hover:brightness-110' },
  { to: 'dismissed', label: 'Dismiss', from: ['open', 'in_progress'], style: 'bg-panel text-bad border-line-strong hover:bg-panel-2' },
  { to: 'open', label: 'Reopen', from: ['resolved', 'dismissed', 'in_progress'], style: 'bg-panel text-ink border-line-strong hover:bg-panel-2' },
];

export function IssueDrawer({ issue, detail, error, onClose, onSetStatus }: {
  issue: Issue;
  detail: IssueDetail | null;
  error: string | null;
  onClose: () => void;
  onSetStatus: (id: string, status: IssueStatus) => void;
}) {
  const reports = detail?.reports ?? [];
  const latest = reports[reports.length - 1];

  return (
    <aside className="absolute inset-y-0 right-0 z-[600] w-[440px] overflow-y-auto border-l border-line bg-panel shadow-[0_8px_28px_rgba(20,28,45,0.16)]">
      <header className="sticky top-0 z-10 flex items-center gap-2.5 border-b border-line bg-panel px-4 py-3">
        <span className="font-mono text-xs text-ink-2">{issue.id}</span>
        <StatusBadge status={issue.status} />
        <button
          type="button"
          onClick={onClose}
          className="ml-auto grid h-7 w-7 place-items-center rounded-md border border-line-strong hover:bg-panel-2"
          aria-label="Close detail"
          title="Close (Esc)"
        >
          ✕
        </button>
      </header>

      <div className="flex flex-col gap-5 p-4">
        <div>
          <h2 className="m-0 text-[17px] font-semibold">{issue.title}</h2>
          <p className="m-0 mt-0.5 text-ink-2">{issue.description}</p>
          <p className="m-0 mt-1 text-xs text-ink-3">
            First reported {formatDateTime(issue.createdAt)} · updated {formatAgo(issue.updatedAt)}
            {issue.resolvedAt ? ` · resolved ${formatDateTime(issue.resolvedAt)}` : ''}
          </p>
        </div>

        <Gallery issue={issue} reports={reports} />

        <Section title="Actions">
          <div className="grid grid-cols-2 gap-2">
            {STATUS_ACTIONS.filter((a) => a.from.includes(issue.status)).map((a) => (
              <button
                key={a.to}
                type="button"
                onClick={() => onSetStatus(issue.id, a.to)}
                className={`h-8 rounded-md border px-3 font-medium ${a.style}`}
              >
                {a.label}
              </button>
            ))}
            <a
              className="grid h-8 place-items-center rounded-md border border-line-strong hover:bg-panel-2"
              href={`https://www.openstreetmap.org/?mlat=${issue.location.lat}&mlon=${issue.location.lng}#map=19/${issue.location.lat}/${issue.location.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              Open in map ↗
            </a>
          </div>
        </Section>

        <Section title={`Priority ${issue.priorityScore} / 100`}>
          {(Object.keys(PRIORITY_MAX) as (keyof typeof PRIORITY_MAX)[]).map((k) => (
            <div key={k} className="mb-1 grid grid-cols-[84px_1fr_64px] items-center gap-2 text-xs">
              <span className="capitalize text-ink-2">{k}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-line">
                <i className="block h-full bg-accent" style={{ width: `${(issue.priorityBreakdown[k] / PRIORITY_MAX[k]) * 100}%` }} />
              </span>
              <span className="text-right tabular text-ink-2">
                {issue.priorityBreakdown[k].toFixed(1)} / {PRIORITY_MAX[k]}
              </span>
            </div>
          ))}
          <p className="m-0 mt-1.5 text-xs text-ink-3">
            Severity {issue.severity} of 5 · {issue.reportCount} merged report{issue.reportCount === 1 ? '' : 's'} · {CATEGORY_LABELS[issue.category]} weight · days open
          </p>
        </Section>

        <Section title="AI analysis">
          {latest ? (
            <dl className="m-0 grid grid-cols-[120px_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
              <Dt>Category</Dt>
              <dd className="m-0 flex items-center gap-2">{CATEGORY_LABELS[issue.category]} <ConfidenceMeter value={avg(reports.map((r) => r.analysis.categoryConfidence))} /></dd>
              <Dt>Severity</Dt>
              <dd className="m-0"><SeverityBadge severity={issue.severity} /></dd>
              <Dt>Rationale</Dt>
              <dd className="m-0">{latest.analysis.severityRationale || '—'}</dd>
              <Dt>Image quality</Dt>
              <dd className="m-0"><ConfidenceMeter value={avg(reports.map((r) => r.analysis.imageQuality))} /></dd>
              <Dt>Location</Dt>
              <dd className="m-0 font-mono text-xs">{issue.location.lat.toFixed(5)}, {issue.location.lng.toFixed(5)}</dd>
            </dl>
          ) : (
            <p className="m-0 text-xs text-ink-3">{error ?? 'Loading…'}</p>
          )}
          <p className="m-0 mt-2 text-xs text-ink-3">Averaged over {reports.length} merged photo{reports.length === 1 ? '' : 's'}. Staff decisions above override the AI.</p>
        </Section>

        {reports.length > 0 && (
          <Section title={`Citizen reports (${reports.length})`}>
            <ul className="m-0 flex list-none flex-col p-0">
              {[...reports].reverse().map((r, k) => (
                <ReportRow key={r.id} report={r} seed={reports.length - k} />
              ))}
            </ul>
          </Section>
        )}
      </div>
    </aside>
  );
}

function Gallery({ issue, reports }: { issue: Issue; reports: Report[] }) {
  const photos = [issue.coverPhotoUrl, ...reports.map((r) => r.photoUrl)].filter((u, i, a) => u && a.indexOf(u) === i);
  const [index, setIndex] = useState(0);
  const [showFix, setShowFix] = useState(false);
  const current = showFix && issue.fixPreviewUrl ? issue.fixPreviewUrl : photos[Math.min(index, photos.length - 1)];

  return (
    <div>
      <div className="relative">
        <Photo key={current} src={current} category={issue.category} seed={index} className="block aspect-[16/10] w-full rounded-lg bg-panel-2 object-cover" alt="Report photo" />
        {issue.fixPreviewUrl && (
          <div className="absolute left-2 top-2 flex overflow-hidden rounded-md border border-white/40 bg-black/45 text-xs text-white backdrop-blur">
            <button type="button" onClick={() => setShowFix(false)} className={`px-2.5 py-1 ${!showFix ? 'bg-white/25 font-semibold' : ''}`}>Reported</button>
            <button type="button" onClick={() => setShowFix(true)} className={`px-2.5 py-1 ${showFix ? 'bg-white/25 font-semibold' : ''}`}>After repair (AI)</button>
          </div>
        )}
      </div>
      {photos.length > 1 && !showFix && (
        <div className="mt-1.5 flex gap-1.5 overflow-x-auto">
          {photos.map((p, k) => (
            <button key={p} type="button" onClick={() => setIndex(k)} className={`shrink-0 rounded border-2 ${k === index ? 'border-accent' : 'border-transparent opacity-70 hover:opacity-100'}`}>
              <Photo src={p} category={issue.category} seed={k} className="block h-10 w-14 rounded-sm object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ReportRow({ report: r, seed }: { report: Report; seed: number }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="grid grid-cols-[48px_1fr] gap-2.5 border-b border-line py-2 last:border-b-0">
      <Photo src={r.photoUrl} category={r.analysis.category} seed={seed} className="h-9 w-12 rounded object-cover" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-ink-3">
          <span>{formatDateTime(r.createdAt)}</span>·
          <span className={r.verdict === 'rejected' ? 'text-bad' : r.verdict === 'merged' ? 'text-ink-2' : 'text-ok'}>
            {r.verdict}{r.analysis.rejectReason ? ` (${REJECT_REASON_LABELS[r.analysis.rejectReason]})` : ''}
          </span>
          ·<span className="tabular">{formatMs(r.pipeline.totalMs)}</span>·
          <span className="tabular">{formatUsd(r.pipeline.totalCostUsd)}</span>
          {r.pipeline.mode === 'mock' && <span className="rounded bg-panel-2 px-1 text-[10px]">mock</span>}
          <button type="button" className="ml-auto text-accent" onClick={() => setOpen((o) => !o)}>
            {open ? 'Hide pipeline' : 'Pipeline'}
          </button>
        </div>
        {r.note && <div className="text-[12.5px]">“{r.note}”</div>}
        {open && (
          <table className="mt-1 w-full text-[11.5px]">
            <tbody>
              {r.pipeline.stages.map((s, k) => (
                <tr key={k} className="border-t border-line">
                  <td className="py-0.5 pr-2 font-medium">{s.stage}</td>
                  <td className="truncate py-0.5 pr-2 font-mono text-ink-2">{s.model ?? '—'}</td>
                  <td className="py-0.5 pr-2 text-right tabular">{formatMs(s.ms)}</td>
                  <td className="py-0.5 text-right tabular">{s.costUsd != null ? formatUsd(s.costUsd) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </li>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="m-0 mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-3">{title}</h4>
      {children}
    </section>
  );
}

function Dt({ children }: { children: ReactNode }) {
  return <dt className="text-ink-2">{children}</dt>;
}

function avg(xs: number[]) {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;
}
