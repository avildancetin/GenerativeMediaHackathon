import { useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown, Maximize2, Pencil, RotateCcw, X } from 'lucide-react';
import { PRIORITY_MAX, type Issue, type IssueDetail, type IssueStatus, type Report, type Severity } from '../types/contract';
import { DISMISS_REASONS, type DepartmentAction, type DepartmentId, type DismissReason, type ProposedIssueFields } from '../types/proposed';
import {
  CATEGORY_LABELS,
  DISMISS_REASON_LABELS,
  PRIORITY_PART_LABELS,
  REJECT_REASON_LABELS,
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  STAGE_LABELS,
  VERDICT_LABELS,
} from '../lib/labels';
import { formatAgo, formatDateTime, formatMs, formatUsd } from '../lib/format';
import { card, iconButton, primaryButton, secondaryButton } from '../lib/ui';
import { ConfidenceMeter, Dot, Photo, PriorityBadge, SectionLabel, SeverityBadge, StatusBadge } from './badges';
import { AssignmentPanel, DepartmentActions, DepartmentAssignedCard } from './Assignment';
import { Timeline } from './Timeline';
import { Lightbox } from './Lightbox';
import type { Api } from '../api/client';

export const DRAWER_WIDTH = 420;

const STATUS_ACTIONS: { to: IssueStatus; label: string; from: IssueStatus[]; kind: 'primary' | 'secondary' | 'danger' }[] = [
  { to: 'in_progress', label: 'Çalışmaya başla', from: ['open'], kind: 'primary' },
  { to: 'resolved', label: 'Çözüldü olarak işaretle', from: ['open', 'in_progress'], kind: 'secondary' },
  { to: 'dismissed', label: 'Geçersiz say', from: ['open', 'in_progress'], kind: 'danger' },
  { to: 'open', label: 'Yeniden aç', from: ['resolved', 'dismissed', 'in_progress'], kind: 'secondary' },
];

const ACTION_CLASS = {
  primary: primaryButton,
  secondary: secondaryButton,
  danger: `${secondaryButton} text-[#c4343a]`,
};

export function IssueDrawer({ api, issue: baseIssue, detail, error, onClose, onSetStatus, onSetSeverity, onDismiss, onAssign, department, onDepartmentAction, canOverrideSeverity }: {
  api: Api;
  issue: Issue;
  detail: IssueDetail | null;
  error: string | null;
  onClose: () => void;
  onSetStatus: (id: string, status: IssueStatus) => void;
  onSetSeverity: (id: string, severity: Severity | null) => void;
  onDismiss: (id: string, reason: DismissReason) => void;
  onAssign: (id: string, department: DepartmentId | null) => void;
  /** Set when a department user is signed in: read-only view with department actions. */
  department: DepartmentId | null;
  /** Coordinator and admin only (contract: severity overrides are coordinator+). */
  canOverrideSeverity: boolean;
  onDepartmentAction: (id: string, action: DepartmentAction, note?: string) => void;
}) {
  // Department fields are optional in the contract (absent on older data or an older backend).
  const issue = baseIssue as Issue & ProposedIssueFields;
  const reports = detail?.reports ?? [];
  const latest = reports[reports.length - 1];
  const [dismissing, setDismissing] = useState(false);
  const mapUrl = `https://www.openstreetmap.org/?mlat=${issue.location.lat}&mlon=${issue.location.lng}#map=19/${issue.location.lat}/${issue.location.lng}`;

  return (
    <aside
      className={`${card} pop-in absolute bottom-4 right-4 top-4 z-[600] flex flex-col overflow-hidden`}
      style={{ width: DRAWER_WIDTH }}
      aria-label="Sorun detayı"
    >
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <StatusBadge status={issue.status} />
        <span className="font-mono text-[11px] text-ink-3">{issue.id}</span>
        <button type="button" onClick={onClose} className={`${iconButton} ml-auto`} aria-label="Detayı kapat" title="Kapat (Esc)">
          <X size={18} />
        </button>
      </header>

      <div className="soft-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <div className="flex gap-3 pb-4">
          <PriorityBadge score={issue.priorityScore} size="lg" />
          <div className="min-w-0">
            <h2 className="m-0 text-[18px] font-semibold leading-snug tracking-tight">{issue.title}</h2>
            <p className="m-0 mt-0.5 text-ink-2">{issue.description}</p>
            <p className="m-0 mt-1 text-[11.5px] text-ink-3 tabular">
              İlk ihbar {formatDateTime(issue.createdAt)} · güncellendi {formatAgo(issue.updatedAt)}
              {issue.status === 'resolved' && issue.resolvedAt ? ` · çözüldü ${formatDateTime(issue.resolvedAt)}` : ''}
            </p>
          </div>
        </div>

        <Gallery issue={issue} reports={reports} />

        {department ? (
          <>
            <DepartmentAssignedCard issue={issue} />
            <DepartmentActions issue={issue} mapUrl={mapUrl} onAction={(action, note) => onDepartmentAction(issue.id, action, note)} />
          </>
        ) : (
          <>
            <AssignmentPanel
              issue={issue}
              confidence={avg(reports.map((r) => r.analysis.categoryConfidence))}
              enabled={api.supportsAssignment}
              onAssign={(d) => onAssign(issue.id, d)}
            />

            {issue.status === 'dismissed' && (
              <p className="m-0 mt-4 rounded-xl bg-subtle px-3 py-2.5 text-[12.5px] text-ink-2">
                Geçersiz sayıldı{issue.dismissReason ? <> · Sebep: <b className="font-semibold text-ink">{DISMISS_REASON_LABELS[issue.dismissReason]}</b></> : ''}
              </p>
            )}

            {dismissing ? (
              <DismissPicker
                reasonSaved={api.supportsStaffOverrides}
                onCancel={() => setDismissing(false)}
                onConfirm={(reason) => {
                  setDismissing(false);
                  onDismiss(issue.id, reason);
                }}
              />
            ) : (
              <div className="grid grid-cols-2 gap-2 py-4">
                {STATUS_ACTIONS.filter((a) => a.from.includes(issue.status))
                  // With assignment, "start work" happens by assigning a department.
                  .filter((a) => !(a.to === 'in_progress' && api.supportsAssignment))
                  .map((a) => (
                  <button
                    key={a.to}
                    type="button"
                    onClick={() => (a.to === 'dismissed' ? setDismissing(true) : onSetStatus(issue.id, a.to))}
                    className={ACTION_CLASS[a.kind]}
                  >
                    {a.label}
                  </button>
                ))}
                <a
                  className={secondaryButton}
                  href={mapUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Haritada aç <ArrowUpRight size={15} />
                </a>
              </div>
            )}
          </>
        )}

        <Section title="Öncelik dökümü" aside={`${issue.priorityScore} / 100`}>
          {(Object.keys(PRIORITY_MAX) as (keyof typeof PRIORITY_MAX)[]).map((k) => (
            <div key={k} className="mb-2 grid grid-cols-[92px_1fr_64px] items-center gap-3 text-[12.5px]">
              <span className="text-ink-2">{PRIORITY_PART_LABELS[k]}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-hover">
                <i className="block h-full rounded-full bg-primary" style={{ width: `${(issue.priorityBreakdown[k] / PRIORITY_MAX[k]) * 100}%` }} />
              </span>
              <span className="text-right text-[12px] text-ink-2 tabular">
                {issue.priorityBreakdown[k].toFixed(1).replace('.', ',')} / {PRIORITY_MAX[k]}
              </span>
            </div>
          ))}
          <p className="m-0 text-[12px] text-ink-3">
            Önem {issue.severity}/5 · {issue.reportCount} birleştirilmiş ihbar · {CATEGORY_LABELS[issue.category]} ağırlığı · açık kaldığı gün
          </p>
        </Section>

        <Section title="AI analizi">
          {latest ? (
            <dl className="m-0 grid grid-cols-[116px_1fr] gap-x-3 gap-y-2.5 text-[13px]">
              <Dt>Kategori</Dt>
              <dd className="m-0 flex items-center gap-2">{CATEGORY_LABELS[issue.category]} <ConfidenceMeter value={avg(reports.map((r) => r.analysis.categoryConfidence))} /></dd>
              <Dt>Önem</Dt>
              <dd className="m-0">
                <SeverityEditor
                  severity={issue.severity}
                  aiSeverity={issue.aiSeverity}
                  enabled={api.supportsStaffOverrides}
                  readOnly={!!department || !canOverrideSeverity}
                  onChange={(s) => onSetSeverity(issue.id, s)}
                />
              </dd>
              <Dt>Gerekçe</Dt>
              <dd className="m-0">{latest.analysis.severityRationale || '—'}</dd>
              <Dt>Konum</Dt>
              <dd className="m-0 font-mono text-[12px] tabular">{issue.location.lat.toFixed(5)}, {issue.location.lng.toFixed(5)}</dd>
            </dl>
          ) : (
            <p className="m-0 text-[12px] text-ink-3">{error ?? 'Yükleniyor…'}</p>
          )}
        </Section>

        <Section title="Zaman çizelgesi">
          {detail ? <Timeline issue={detail.issue} reports={reports} /> : <p className="m-0 text-[12px] text-ink-3">{error ?? 'Yükleniyor…'}</p>}
        </Section>

        {reports.length > 0 && (
          <Section title="Vatandaş ihbarları" aside={String(reports.length)}>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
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
  const [open, setOpen] = useState(false);
  const current = photos[Math.min(index, photos.length - 1)];

  return (
    <div>
      {current ? (
        // Click to see the photo full screen (zoom, arrows between photos, Esc to close).
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative block w-full cursor-zoom-in overflow-hidden rounded-xl"
          aria-label="Fotoğrafı büyüt"
          title="Büyütmek için tıkla"
        >
          <Photo key={current} src={current} category={issue.category} seed={index} className="block aspect-[16/10] w-full bg-hover object-cover" alt="İhbar fotoğrafı" />
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[11.5px] font-medium text-white opacity-80 transition-opacity group-hover:opacity-100">
            <Maximize2 size={12} /> Büyüt
          </span>
        </button>
      ) : (
        <Photo src={current} category={issue.category} seed={index} className="block aspect-[16/10] w-full rounded-xl bg-hover object-cover" alt="İhbar fotoğrafı" />
      )}
      {open && current && (
        <Lightbox photos={photos as string[]} index={Math.min(index, photos.length - 1)} onIndex={setIndex} onClose={() => setOpen(false)} />
      )}
      {photos.length > 1 && (
        <div className="soft-scroll mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {photos.map((p, k) => (
            <button
              key={p}
              type="button"
              onClick={() => setIndex(k)}
              className={`shrink-0 overflow-hidden rounded-lg ring-2 ring-offset-1 ${k === index ? 'ring-primary' : 'ring-transparent opacity-70 hover:opacity-100'}`}
            >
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
  const [zoomed, setZoomed] = useState(false);
  const verdictColor = r.verdict === 'rejected' ? 'text-[#c4343a]' : r.verdict === 'accepted' ? 'text-green' : 'text-ink-2';
  return (
    <li className="rounded-xl p-2 hover:bg-subtle">
      <div className="grid grid-cols-[48px_1fr] gap-3">
        {r.photoUrl ? (
          <button type="button" onClick={() => setZoomed(true)} className="cursor-zoom-in" aria-label="Fotoğrafı büyüt" title="Büyütmek için tıkla">
            <Photo src={r.photoUrl} category={r.analysis.category} seed={seed} className="h-10 w-12 rounded-lg object-cover" />
          </button>
        ) : (
          <Photo src={r.photoUrl} category={r.analysis.category} seed={seed} className="h-10 w-12 rounded-lg object-cover" />
        )}
        {zoomed && r.photoUrl && <Lightbox photos={[r.photoUrl]} index={0} onIndex={() => undefined} onClose={() => setZoomed(false)} />}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-ink-3 tabular">
            <span className={`font-semibold ${verdictColor}`}>
              {VERDICT_LABELS[r.verdict]}{r.analysis.rejectReason ? ` (${REJECT_REASON_LABELS[r.analysis.rejectReason]})` : ''}
            </span>
            · <span>{formatDateTime(r.createdAt)}</span>
            {r.pipeline.mode === 'mock' && <span className="rounded-full bg-hover px-1.5 text-[10px]">mock</span>}
            <button
              type="button"
              className="ml-auto inline-flex items-center gap-0.5 font-medium text-ink-2 hover:text-ink"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
            >
              {formatMs(r.pipeline.totalMs)} · {formatUsd(r.pipeline.totalCostUsd)}
              <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          </div>
          {r.note && <div className="text-[13px]">“{r.note}”</div>}
        </div>
      </div>
      {open && (
        <table className="mt-2 w-full overflow-hidden rounded-lg bg-subtle text-[11.5px] tabular">
          <tbody>
            {r.pipeline.stages.map((s, k) => (
              <tr key={k}>
                <td className="px-2 py-1 font-medium">{STAGE_LABELS[s.stage] ?? s.stage}</td>
                <td className="max-w-[140px] truncate px-2 py-1 font-mono text-[10.5px] text-ink-2">{s.model ?? '—'}</td>
                <td className="px-2 py-1 text-right">{formatMs(s.ms)}</td>
                <td className="px-2 py-1 text-right">{s.costUsd != null ? formatUsd(s.costUsd) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </li>
  );
}

/** Shows the severity and lets staff override the AI's value (or go back to it). */
function SeverityEditor({ severity, aiSeverity, enabled, readOnly, onChange }: {
  severity: Severity;
  aiSeverity?: Severity;
  enabled: boolean;
  readOnly: boolean;
  onChange: (s: Severity | null) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-hover p-1" role="radiogroup" aria-label="Önem derecesi">
          {([1, 2, 3, 4, 5] as Severity[]).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={s === severity}
              title={SEVERITY_LABELS[s]}
              onClick={() => {
                setEditing(false);
                if (s !== severity) onChange(s);
              }}
              className={`flex h-8 items-center justify-center gap-1 rounded-lg text-[12.5px] font-semibold ${
                s === severity ? 'bg-surface shadow-soft' : 'text-ink-2 hover:text-ink'
              }`}
            >
              <Dot color={SEVERITY_COLORS[s]} size={7} />
              {s}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setEditing(false)} className="self-start text-[12px] text-ink-3 hover:text-ink">
          Vazgeç
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-center gap-2">
        <SeverityBadge severity={severity} />
        {!readOnly && <button
          type="button"
          disabled={!enabled}
          onClick={() => setEditing(true)}
          title={enabled ? 'Önem derecesini değiştir' : 'Backend desteği bekleniyor: bu özellik API sözleşmesinde henüz yok'}
          className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[12px] font-medium text-ink-2 hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Pencil size={12} /> Değiştir
        </button>}
      </span>
      {aiSeverity != null && (
        <span className="flex items-center gap-1.5 text-[11.5px] text-ink-3">
          Koordinatör düzeltti · AI önerisi: {aiSeverity} ({SEVERITY_LABELS[aiSeverity]})
          {!readOnly && <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-0.5 font-medium text-ink-2 hover:text-ink"
            title="AI'ın değerine dön"
          >
            <RotateCcw size={11} /> Geri al
          </button>}
        </span>
      )}
    </div>
  );
}

/** Required reason before dismissing an issue. */
function DismissPicker({ reasonSaved, onCancel, onConfirm }: {
  reasonSaved: boolean;
  onCancel: () => void;
  onConfirm: (reason: DismissReason) => void;
}) {
  const [reason, setReason] = useState<DismissReason | null>(null);
  return (
    <div className="my-4 rounded-xl border border-line p-3" role="dialog" aria-label="Geçersiz sayma sebebi">
      <div className="mb-2 text-[13px] font-semibold">Neden geçersiz sayılıyor?</div>
      <div className="flex flex-col gap-1" role="radiogroup">
        {DISMISS_REASONS.map((r) => (
          <label key={r} className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 ${reason === r ? 'bg-selected' : 'hover:bg-hover'}`}>
            <input type="radio" name="dismiss-reason" className="accent-[var(--color-primary)]" checked={reason === r} onChange={() => setReason(r)} />
            {DISMISS_REASON_LABELS[r]}
          </label>
        ))}
      </div>
      {!reasonSaved && (
        <p className="m-0 mt-2 text-[11.5px] text-ink-3">Not: sebep şu an backend'e kaydedilmiyor, sadece durum değişiyor (API sözleşmesinde henüz yok).</p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton}>Vazgeç</button>
        <button type="button" disabled={!reason} onClick={() => reason && onConfirm(reason)} className={`${primaryButton} disabled:opacity-40`}>
          Geçersiz say
        </button>
      </div>
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-4">
      <div className="mb-3 flex items-center justify-between">
        <SectionLabel className="text-[13px] text-ink">{title}</SectionLabel>
        {aside && <span className="text-[12px] font-medium text-ink-3 tabular">{aside}</span>}
      </div>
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
