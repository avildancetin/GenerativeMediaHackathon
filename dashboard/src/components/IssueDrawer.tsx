import { useState, type ReactNode } from 'react';
import { PRIORITY_MAX, type Issue, type IssueDetail, type IssueStatus, type Report } from '../types/contract';
import { CATEGORY_LABELS, PRIORITY_PART_LABELS, REJECT_REASON_LABELS, STAGE_LABELS, VERDICT_LABELS } from '../lib/labels';
import { formatAgo, formatDateTime, formatMs, formatUsd } from '../lib/format';
import { ConfidenceMeter, Photo, PriorityBadge, SectionLabel, SeverityBadge, StatusBadge } from './badges';

const STATUS_ACTIONS: { to: IssueStatus; label: string; from: IssueStatus[]; style: string }[] = [
  { to: 'in_progress', label: 'Çalışmaya başla', from: ['open'], style: 'bg-accent text-white border-accent hover:bg-[#c94f02]' },
  { to: 'resolved', label: 'Çözüldü olarak işaretle', from: ['open', 'in_progress'], style: 'bg-ink text-panel border-ink hover:bg-[#2a2a28]' },
  { to: 'dismissed', label: 'Geçersiz say', from: ['open', 'in_progress'], style: 'bg-panel text-danger border-frame hover:bg-hover' },
  { to: 'open', label: 'Yeniden aç', from: ['resolved', 'dismissed', 'in_progress'], style: 'bg-panel text-ink border-frame hover:bg-hover' },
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
    <aside className="absolute inset-y-0 right-0 z-[600] flex w-[440px] flex-col border-l border-frame bg-panel">
      <header className="flex h-10 shrink-0 items-stretch border-b border-frame">
        <span className="flex items-center border-r border-line px-3 font-mono text-[11px] text-ink-2">{issue.id}</span>
        <span className="flex items-center px-3"><StatusBadge status={issue.status} /></span>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto flex items-center gap-2 border-l border-frame px-3 font-mono text-[11px] uppercase tracking-widest hover:bg-ink hover:text-panel"
          aria-label="Detayı kapat"
          title="Kapat (Esc)"
        >
          Kapat ✕
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex gap-3 border-b border-line p-4">
          <PriorityBadge score={issue.priorityScore} size="lg" />
          <div className="min-w-0">
            <h2 className="m-0 text-[17px] font-semibold leading-snug">{issue.title}</h2>
            <p className="m-0 mt-0.5 text-ink-2">{issue.description}</p>
            <p className="m-0 mt-1 font-mono text-[10.5px] text-ink-3 tabular">
              İlk ihbar {formatDateTime(issue.createdAt)} · güncellendi {formatAgo(issue.updatedAt)}
              {issue.resolvedAt ? ` · çözüldü ${formatDateTime(issue.resolvedAt)}` : ''}
            </p>
          </div>
        </div>

        <Gallery issue={issue} reports={reports} />

        <Section title="İşlemler">
          <div className="grid grid-cols-2 gap-px border border-frame bg-frame">
            {STATUS_ACTIONS.filter((a) => a.from.includes(issue.status)).map((a) => (
              <button
                key={a.to}
                type="button"
                onClick={() => onSetStatus(issue.id, a.to)}
                className={`h-9 px-3 text-[12.5px] font-semibold ${a.style}`}
              >
                {a.label}
              </button>
            ))}
            <a
              className="grid h-9 place-items-center bg-panel text-[12.5px] font-semibold hover:bg-hover"
              href={`https://www.openstreetmap.org/?mlat=${issue.location.lat}&mlon=${issue.location.lng}#map=19/${issue.location.lat}/${issue.location.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              Haritada aç ↗
            </a>
          </div>
        </Section>

        <Section title={`Öncelik dökümü · ${issue.priorityScore} / 100`}>
          {(Object.keys(PRIORITY_MAX) as (keyof typeof PRIORITY_MAX)[]).map((k) => (
            <div key={k} className="mb-1.5 grid grid-cols-[96px_1fr_72px] items-center gap-2 text-xs">
              <span className="text-ink-2">{PRIORITY_PART_LABELS[k]}</span>
              <span className="h-2 border border-line bg-canvas">
                <i className="block h-full bg-ink" style={{ width: `${(issue.priorityBreakdown[k] / PRIORITY_MAX[k]) * 100}%` }} />
              </span>
              <span className="text-right font-mono text-[11px] text-ink-2 tabular">
                {issue.priorityBreakdown[k].toFixed(1).replace('.', ',')} / {PRIORITY_MAX[k]}
              </span>
            </div>
          ))}
          <p className="m-0 mt-1.5 text-xs text-ink-3">
            Önem {issue.severity}/5 · {issue.reportCount} birleştirilmiş ihbar · {CATEGORY_LABELS[issue.category]} ağırlığı · açık kaldığı gün
          </p>
        </Section>

        <Section title="AI analizi">
          {latest ? (
            <dl className="m-0 grid grid-cols-[120px_1fr] gap-x-3 gap-y-2 text-[12.5px]">
              <Dt>Kategori</Dt>
              <dd className="m-0 flex items-center gap-2">{CATEGORY_LABELS[issue.category]} <ConfidenceMeter value={avg(reports.map((r) => r.analysis.categoryConfidence))} /></dd>
              <Dt>Önem</Dt>
              <dd className="m-0"><SeverityBadge severity={issue.severity} /></dd>
              <Dt>Gerekçe</Dt>
              <dd className="m-0">{latest.analysis.severityRationale || '—'}</dd>
              <Dt>Görüntü kalitesi</Dt>
              <dd className="m-0"><ConfidenceMeter value={avg(reports.map((r) => r.analysis.imageQuality))} /></dd>
              <Dt>Konum</Dt>
              <dd className="m-0 font-mono text-xs tabular">{issue.location.lat.toFixed(5)}, {issue.location.lng.toFixed(5)}</dd>
            </dl>
          ) : (
            <p className="m-0 font-mono text-xs text-ink-3">{error ?? 'Yükleniyor…'}</p>
          )}
          <p className="m-0 mt-2 text-xs text-ink-3">
            {reports.length} birleştirilmiş fotoğrafın ortalaması. Personelin yukarıdaki kararları AI'ın önüne geçer.
          </p>
        </Section>

        {reports.length > 0 && (
          <Section title={`Vatandaş ihbarları · ${reports.length}`}>
            <ul className="m-0 flex list-none flex-col border-t border-line p-0">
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
    <div className="border-b border-line">
      <div className="relative">
        <Photo key={current} src={current} category={issue.category} seed={index} className="block aspect-[16/10] w-full bg-canvas object-cover" alt="İhbar fotoğrafı" />
        {issue.fixPreviewUrl && (
          <div className="absolute left-3 top-3 flex border border-frame bg-panel font-mono text-[10.5px] font-semibold uppercase tracking-wide">
            <button type="button" onClick={() => setShowFix(false)} className={`px-2.5 py-1 ${!showFix ? 'bg-ink text-panel' : 'hover:bg-hover'}`}>İhbar edilen</button>
            <button type="button" onClick={() => setShowFix(true)} className={`border-l border-frame px-2.5 py-1 ${showFix ? 'bg-accent text-white' : 'hover:bg-hover'}`}>Onarım sonrası (AI)</button>
          </div>
        )}
      </div>
      {photos.length > 1 && !showFix && (
        <div className="flex gap-px overflow-x-auto border-t border-line bg-line">
          {photos.map((p, k) => (
            <button key={p} type="button" onClick={() => setIndex(k)} className={`shrink-0 border-b-2 ${k === index ? 'border-accent' : 'border-transparent opacity-60 hover:opacity-100'}`}>
              <Photo src={p} category={issue.category} seed={k} className="block h-11 w-16 object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ReportRow({ report: r, seed }: { report: Report; seed: number }) {
  const [open, setOpen] = useState(false);
  const verdictColor = r.verdict === 'rejected' ? 'text-danger' : r.verdict === 'accepted' ? 'text-accent' : 'text-ink-2';
  return (
    <li className="grid grid-cols-[48px_1fr] gap-2.5 border-b border-line py-2 last:border-b-0">
      <Photo src={r.photoUrl} category={r.analysis.category} seed={seed} className="h-9 w-12 object-cover" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-1.5 font-mono text-[10.5px] text-ink-3 tabular">
          <span>{formatDateTime(r.createdAt)}</span>·
          <span className={`font-semibold uppercase ${verdictColor}`}>
            {VERDICT_LABELS[r.verdict]}{r.analysis.rejectReason ? ` (${REJECT_REASON_LABELS[r.analysis.rejectReason]})` : ''}
          </span>
          ·<span>{formatMs(r.pipeline.totalMs)}</span>·<span>{formatUsd(r.pipeline.totalCostUsd)}</span>
          {r.pipeline.mode === 'mock' && <span className="border border-line px-1 text-[9.5px] uppercase">mock</span>}
          <button type="button" className="ml-auto font-semibold uppercase tracking-wider text-accent hover:underline" onClick={() => setOpen((o) => !o)}>
            {open ? 'Gizle' : 'Hat'}
          </button>
        </div>
        {r.note && <div className="text-[12.5px]">“{r.note}”</div>}
        {open && (
          <table className="mt-1.5 w-full border border-line font-mono text-[10.5px] tabular">
            <tbody>
              {r.pipeline.stages.map((s, k) => (
                <tr key={k} className="border-b border-line last:border-b-0">
                  <td className="px-1.5 py-0.5 font-semibold">{STAGE_LABELS[s.stage] ?? s.stage}</td>
                  <td className="max-w-[140px] truncate px-1.5 py-0.5 text-ink-2">{s.model ?? '—'}</td>
                  <td className="px-1.5 py-0.5 text-right">{formatMs(s.ms)}</td>
                  <td className="px-1.5 py-0.5 text-right">{s.costUsd != null ? formatUsd(s.costUsd) : ''}</td>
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
    <section className="border-b border-line p-4">
      <SectionLabel className="mb-2.5 block">{title}</SectionLabel>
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
