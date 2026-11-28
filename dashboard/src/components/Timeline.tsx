import type { Issue, Report, StatusChange } from '../types/contract';
import type { IssueActivity } from '../types/proposed';
import { CATEGORY_LABELS, DISMISS_REASON_LABELS } from '../lib/labels';
import { DEPARTMENT_LABELS, RETURN_REASON_LABELS } from '../lib/departments';
import { formatDay, formatTime } from '../lib/format';

interface Item {
  at: string;
  title: string;
  detail?: string;
  note?: string;
  tone: string;
}

const TONE = {
  report: 'var(--color-orange)',
  merged: '#8c939e',
  assigned: 'var(--color-blue)',
  resolved: 'var(--color-green)',
  returned: 'var(--color-amber)',
  failed: 'var(--color-red)',
  neutral: '#8c939e',
};

function eventItem(e: IssueActivity): Item {
  const dept = e.department ? DEPARTMENT_LABELS[e.department] : '';
  const by = e.actorDepartment ? DEPARTMENT_LABELS[e.actorDepartment] : (e.by?.displayName ?? 'Sistem');
  switch (e.kind) {
    case 'assigned':
      return e.fromDepartment
        ? { at: e.at, title: `${dept} birimine aktarıldı`, detail: `Önceki birim: ${DEPARTMENT_LABELS[e.fromDepartment]}`, tone: TONE.assigned }
        : { at: e.at, title: `${dept} birimine yönlendirildi`, detail: `${by} atadı`, tone: TONE.assigned };
    case 'unassigned':
      return { at: e.at, title: `${dept} atamadan çıkarıldı`, tone: TONE.neutral };
    case 'started':
      return { at: e.at, title: 'Çalışma başlatıldı', detail: by, tone: TONE.assigned };
    case 'resolved':
      return { at: e.at, title: 'Çözüldü olarak işaretlendi', detail: by, tone: TONE.resolved };
    case 'reopened':
      return { at: e.at, title: 'Yeniden açıldı', detail: by, tone: TONE.neutral };
    case 'dismissed':
      return { at: e.at, title: 'Geçersiz sayıldı', detail: e.dismissReason ? DISMISS_REASON_LABELS[e.dismissReason] : undefined, tone: TONE.neutral };
    case 'severity_changed':
      return { at: e.at, title: `Önem ${e.severityFrom} → ${e.severityTo} olarak değiştirildi`, detail: by, tone: TONE.neutral };
    case 'other_department':
    case 'cannot_repair':
      return {
        at: e.at,
        title: `${dept} geri gönderdi`,
        detail: RETURN_REASON_LABELS[e.kind],
        note: e.note,
        tone: e.kind === 'cannot_repair' ? TONE.failed : TONE.returned,
      };
  }
}

/** Contract status history (real API), used when the proposed event history is not available. */
function statusItem(change: StatusChange): Item | null {
  if (change.from === null) return null; // creation: already shown as "İhbar alındı"
  const by = change.by?.displayName ?? 'Sistem';
  switch (change.to) {
    case 'in_progress':
      return { at: change.at, title: 'Çalışma başlatıldı', detail: by, tone: TONE.assigned };
    case 'resolved':
      return { at: change.at, title: 'Çözüldü olarak işaretlendi', detail: by, tone: TONE.resolved };
    case 'dismissed':
      return { at: change.at, title: 'Geçersiz sayıldı', detail: by, tone: TONE.neutral };
    case 'open':
      return { at: change.at, title: 'Yeniden açıldı', detail: by, tone: TONE.neutral };
  }
}

/** Report arrivals plus staff and department actions, oldest first. Consecutive merges collapse. */
function buildItems(issue: Issue, reports: Report[]): Item[] {
  const history = issue.activity ?? [];
  const sortedReports = [...reports].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const raw: (Item & { merged?: boolean })[] = [
    ...sortedReports.map((r, k) =>
      k === 0
        ? {
            at: r.createdAt,
            title: 'İhbar alındı',
            detail: `AI doğruladı: ${CATEGORY_LABELS[r.analysis.category]}, önem ${r.analysis.severity}`,
            tone: TONE.report,
          }
        : { at: r.createdAt, title: '', tone: TONE.merged, merged: true },
    ),
    // issue.activity covers every staff status change (with departments and notes); a backend
    // without the departments feature only has the contract's statusHistory.
    ...(history.length
      ? history.map(eventItem)
      : (issue.statusHistory ?? []).map(statusItem).filter((x): x is Item => x !== null)),
  ];
  if (!sortedReports.length) raw.push({ at: issue.createdAt, title: 'İhbar alındı', tone: TONE.report });
  raw.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  const items: Item[] = [];
  let run: string[] = [];
  const flush = () => {
    if (!run.length) return;
    const first = run[0];
    const last = run[run.length - 1];
    items.push({
      at: first,
      title: run.length === 1 ? 'Yeni bir ihbar birleştirildi' : `${run.length} yeni ihbar birleştirildi`,
      detail: run.length > 1 && formatDay(first) !== formatDay(last) ? `${formatDay(first)} – ${formatDay(last)} arası` : 'Aynı soruna gelen vatandaş ihbarı',
      tone: TONE.merged,
    });
    run = [];
  };
  for (const item of raw) {
    if (item.merged) run.push(item.at);
    else {
      flush();
      items.push(item);
    }
  }
  flush();
  return items;
}

export function Timeline({ issue, reports }: { issue: Issue; reports: Report[] }) {
  const items = buildItems(issue, reports);
  return (
    <ol className="m-0 list-none p-0">
      {items.map((item, k) => (
        <li key={`${item.at}-${k}`} className="grid grid-cols-[76px_16px_1fr] gap-x-2.5">
          <div className="pt-px text-right">
            <div className="text-[12.5px] font-semibold tabular">{formatDay(item.at)}</div>
            <div className="text-[11px] text-ink-3 tabular">{formatTime(item.at)}</div>
          </div>
          <div className="relative flex justify-center">
            <span className="relative z-[1] mt-1 h-2.5 w-2.5 rounded-full ring-[3px] ring-surface" style={{ background: item.tone }} />
            {k < items.length - 1 && <span className="absolute bottom-0 top-3 w-px bg-line-strong" />}
          </div>
          <div className="min-w-0 pb-4">
            <div className="text-[13px] font-medium">{item.title}</div>
            {item.detail && <div className="text-[12px] text-ink-3">{item.detail}</div>}
            {item.note && <div className="mt-1 rounded-lg bg-subtle px-2.5 py-1.5 text-[12.5px] text-ink-2">“{item.note}”</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
