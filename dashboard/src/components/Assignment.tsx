import { useState } from 'react';
import { ArrowUpRight, Building2, Check, CircleCheck, Undo2, Sparkles, Wrench } from 'lucide-react';
import type { Issue } from '../types/contract';
import type { DepartmentAction, DepartmentId, IssueReturn, ProposedIssueFields, ReturnReason } from '../types/proposed';
import { DEPARTMENT_IDS, DEPARTMENT_LABELS, RETURN_REASON_LABELS, suggestDepartment, suggestFor } from '../lib/departments';
import { CATEGORY_LABELS } from '../lib/labels';
import { formatAgo, percent } from '../lib/format';
import { primaryButton, secondaryButton } from '../lib/ui';

const NOT_SUPPORTED = 'Backend desteği bekleniyor: atama API sözleşmesinde henüz yok';

/** Responsible department: suggestion from the AI category, one-click assign, or a manual pick. */
export function AssignmentPanel({ issue, confidence, enabled, onAssign }: {
  issue: Issue & ProposedIssueFields;
  /** Average AI category confidence of the merged reports (0 while loading). */
  confidence: number;
  enabled: boolean;
  onAssign: (department: DepartmentId | null) => void;
}) {
  const [picking, setPicking] = useState(false);
  const assigned = issue.assignedTo;
  const returned = !assigned ? issue.returned : undefined;
  // Do not suggest the department that just said it is not theirs.
  const rule = suggestDepartment(issue.category);
  const suggested = suggestFor(issue);

  if (!assigned && issue.status === 'dismissed') return null;

  if (picking) {
    return (
      <DepartmentPicker
        current={assigned ?? suggested}
        suggested={suggested}
        canUnassign={!!assigned}
        onCancel={() => setPicking(false)}
        onConfirm={(d) => {
          setPicking(false);
          if (d !== (assigned ?? null)) onAssign(d);
        }}
      />
    );
  }

  if (assigned) {
    return (
      <div className="mt-4 flex items-start gap-3 rounded-xl border border-line p-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-hover text-ink">
          <Building2 size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11.5px] text-ink-3">Sorumlu birim</span>
          <span className="block truncate text-[13.5px] font-semibold">{DEPARTMENT_LABELS[assigned]}</span>
          <span className="block text-[11.5px] text-ink-3">
            {issue.assignedAt ? `Atandı ${formatAgo(issue.assignedAt)}` : 'Atandı'}
            {suggested && suggested !== assigned ? ` · AI önerisi: ${DEPARTMENT_LABELS[suggested]}` : ''}
          </span>
          {issue.returned && <PreviousReturn returned={issue.returned} />}
        </span>
        <button
          type="button"
          disabled={!enabled}
          title={enabled ? 'Birimi değiştir' : NOT_SUPPORTED}
          onClick={() => setPicking(true)}
          className="rounded-lg px-2 py-1 text-[12px] font-medium text-ink-2 hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          Değiştir
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-line p-3">
      {returned && <ReturnedBanner returned={returned} />}
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#eef3ff] text-blue">
          <Sparkles size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11.5px] text-ink-3">{suggested ? 'Önerilen birim' : 'Sorumlu birim'}</span>
          <span className="block text-[13.5px] font-semibold">
            {suggested ? DEPARTMENT_LABELS[suggested] : rule ? 'Öneri yok, birimi siz seçin' : 'Bu kategori için öneri yok'}
          </span>
          <span className="block text-[11.5px] text-ink-3">
            AI kategorisi: {CATEGORY_LABELS[issue.category]}
            {confidence > 0 ? ` · ${percent(confidence)} güven` : ''}
          </span>
        </span>
      </div>
      <div className={`mt-3 grid gap-2 ${suggested ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {suggested && (
          <button type="button" disabled={!enabled} title={enabled ? undefined : NOT_SUPPORTED} onClick={() => onAssign(suggested)} className={`${primaryButton} disabled:opacity-40`}>
            <Check size={15} /> Öneriyle ata
          </button>
        )}
        <button type="button" disabled={!enabled} title={enabled ? undefined : NOT_SUPPORTED} onClick={() => setPicking(true)} className={`${suggested ? secondaryButton : primaryButton} disabled:opacity-40`}>
          {suggested ? 'Başka birim seç' : 'Birim seç'}
        </button>
      </div>
      <p className="m-0 mt-2 text-[11.5px] text-ink-3">
        {enabled ? (issue.status === 'open' ? 'Atanınca durum "Çalışılıyor" olur.' : '') : 'Atama API sözleşmesinde henüz yok; şimdilik sadece öneri gösteriliyor.'}
      </p>
    </div>
  );
}

function DepartmentPicker({ current, suggested, canUnassign, onCancel, onConfirm }: {
  current: DepartmentId | null;
  suggested: DepartmentId | null;
  canUnassign: boolean;
  onCancel: () => void;
  onConfirm: (d: DepartmentId | null) => void;
}) {
  const [choice, setChoice] = useState<DepartmentId | null>(current);
  return (
    <div className="mt-4 rounded-xl border border-line p-3" role="dialog" aria-label="Birim seç">
      <div className="mb-2 text-[13px] font-semibold">Hangi birime atansın?</div>
      <div className="flex flex-col gap-1" role="radiogroup">
        {DEPARTMENT_IDS.map((d) => (
          <label key={d} className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 ${choice === d ? 'bg-selected' : 'hover:bg-hover'}`}>
            <input type="radio" name="department" className="accent-[var(--color-primary)]" checked={choice === d} onChange={() => setChoice(d)} />
            <span className="flex-1">{DEPARTMENT_LABELS[d]}</span>
            {d === suggested && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#eef3ff] px-2 py-px text-[11px] font-semibold text-blue">
                <Sparkles size={11} /> Öneri
              </span>
            )}
          </label>
        ))}
      </div>
      {canUnassign && (
        <button type="button" onClick={() => onConfirm(null)} className="mt-2 text-[12px] font-medium text-[#c4343a] hover:underline">
          Atamayı kaldır
        </button>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton}>Vazgeç</button>
        <button type="button" disabled={!choice} onClick={() => choice && onConfirm(choice)} className={`${primaryButton} disabled:opacity-40`}>
          Ata
        </button>
      </div>
    </div>
  );
}

function ReturnedBanner({ returned }: { returned: IssueReturn }) {
  const cannot = returned.reason === 'cannot_repair';
  return (
    <div className={`mb-3 rounded-lg px-3 py-2 text-[12.5px] ${cannot ? 'bg-[#fdeced] text-[#a52a30]' : 'bg-[#fff4e5] text-[#8a4b08]'}`}>
      <div className="font-semibold">
        {DEPARTMENT_LABELS[returned.department]} geri gönderdi · {RETURN_REASON_LABELS[returned.reason]}
      </div>
      {returned.note && <div className="mt-0.5">“{returned.note}”</div>}
      <div className="mt-0.5 text-[11.5px] opacity-80">{formatAgo(returned.at)}</div>
    </div>
  );
}

/** Shown on an assigned issue that was sent back before, so the reason is not lost on reassignment. */
function PreviousReturn({ returned }: { returned: IssueReturn }) {
  return (
    <span className="mt-1.5 block rounded-lg bg-subtle px-2 py-1 text-[11.5px] text-ink-2">
      Daha önce {DEPARTMENT_LABELS[returned.department]} geri gönderdi · {RETURN_REASON_LABELS[returned.reason]}
      {returned.note ? <>: “{returned.note}”</> : ''}
    </span>
  );
}

/** Department view: who assigned it and when. */
export function DepartmentAssignedCard({ issue }: { issue: Issue & ProposedIssueFields }) {
  if (!issue.assignedTo) return null;
  return (
    <div className="mt-4 flex items-center gap-3 rounded-xl border border-line p-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-hover text-ink">
        <Building2 size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-semibold">Biriminize atandı</span>
        <span className="block text-[11.5px] text-ink-3">
          Koordinatör tarafından{issue.assignedAt ? ` · ${formatAgo(issue.assignedAt)}` : ''}
        </span>
        {issue.returned && <PreviousReturn returned={issue.returned} />}
      </span>
    </div>
  );
}

const RETURN_COPY: Record<ReturnReason, { title: string; hint: string; placeholder: string; noteRequired: boolean }> = {
  other_department: {
    title: 'Başka bir birimin sorumluluk alanı',
    hint: 'İş koordinatöre geri döner ve sizin listenizden çıkar. Doğru birimi koordinatör seçer.',
    placeholder: 'Hangi birimin işi? Kısa bir not ekleyin (isteğe bağlı)',
    noteRequired: false,
  },
  cannot_repair: {
    title: 'Onarılamadı',
    hint: 'İş koordinatöre geri döner ve sizin listenizden çıkar. Sebebi mutlaka yazın.',
    placeholder: 'Neden onarılamadı? Örn. malzeme yok, başka kurumun çalışması bekleniyor',
    noteRequired: true,
  },
};

/** Department actions: resolve, or send the issue back to the coordinator with a reason. */
export function DepartmentActions({ issue, mapUrl, onAction }: {
  issue: Issue;
  mapUrl: string;
  onAction: (action: DepartmentAction, note?: string) => void;
}) {
  const [returning, setReturning] = useState<ReturnReason | null>(null);
  const [note, setNote] = useState('');
  const active = issue.status === 'open' || issue.status === 'in_progress';

  if (returning) {
    const copy = RETURN_COPY[returning];
    const ok = !copy.noteRequired || note.trim().length > 0;
    return (
      <div className="my-4 rounded-xl border border-line p-3" role="dialog" aria-label={copy.title}>
        <div className="text-[13px] font-semibold">{copy.title}</div>
        <p className="m-0 mt-0.5 text-[12px] text-ink-3">{copy.hint}</p>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          autoFocus
          placeholder={copy.placeholder}
          className="mt-2.5 w-full resize-none rounded-xl border border-line bg-subtle px-3 py-2 text-[13px] outline-none placeholder:text-ink-3 focus:border-line-strong focus:bg-surface"
        />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setReturning(null); setNote(''); }} className={secondaryButton}>Vazgeç</button>
          <button type="button" disabled={!ok} onClick={() => onAction(returning, note.trim())} className={`${primaryButton} disabled:opacity-40`}>
            Koordinatöre gönder
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 py-4">
      {active && (
        <>
          <button type="button" onClick={() => onAction('resolve')} className={`${primaryButton} col-span-2`}>
            <CircleCheck size={15} /> Çözüldü olarak işaretle
          </button>
          <button type="button" onClick={() => setReturning('cannot_repair')} className={secondaryButton}>
            <Wrench size={15} /> Onarılamadı
          </button>
          <button type="button" onClick={() => setReturning('other_department')} className={secondaryButton} title="Başka bir birimin sorumluluk alanı">
            <Undo2 size={15} /> Geri gönder
          </button>
        </>
      )}
      <a className={`${secondaryButton} ${active ? 'col-span-2' : ''}`} href={mapUrl} target="_blank" rel="noreferrer">
        Haritada aç <ArrowUpRight size={15} />
      </a>
      {!active && issue.status === 'resolved' && (
        <p className="m-0 self-center text-[12px] text-ink-3">Çözüldü olarak işaretlendi. Koordinatör gerekirse yeniden açar.</p>
      )}
    </div>
  );
}
