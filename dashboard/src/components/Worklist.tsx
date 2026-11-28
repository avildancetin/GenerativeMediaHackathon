import { useEffect, useRef, useState, type RefObject } from 'react';
import { Search, X } from 'lucide-react';
import { ISSUE_STATUSES, type Issue } from '../types/contract';
import { STATUS_COLORS, STATUS_LABELS } from '../lib/labels';
import type { FilterState, Sort, SortKey } from '../lib/filters';
import { card, primaryButton, secondaryButton } from '../lib/ui';
import { DEPARTMENT_IDS, DEPARTMENT_LABELS } from '../lib/departments';
import type { DepartmentId } from '../types/proposed';
import { formatNumber } from '../lib/format';
import { Dot, Kbd } from './badges';
import { IssueTable } from './IssueTable';

const SORT_LABELS: Record<SortKey, string> = {
  priority: 'önceliğe',
  severity: 'öneme',
  reports: 'ihbar sayısına',
  age: 'bekleme süresine',
};

/** Floating card: search, status chips with live counts, ranked table. */
export function Worklist({ issues, visible, filters, onFilters, sort, onSort, selectedId, freshIds, onSelect, onHover, searchRef, criticalNotStarted, error, title, width, showDepartment, suggestions, onApplySuggestions }: {
  issues: Issue[];
  visible: Issue[];
  filters: FilterState;
  onFilters: (f: FilterState) => void;
  sort: Sort;
  onSort: (s: Sort) => void;
  selectedId: string | null;
  freshIds: Set<string>;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  criticalNotStarted: number;
  error: string | null;
  title: string;
  width: number;
  showDepartment: boolean;
  /** Admin only (null hides the button): open, unassigned issues in view with a suggested department. */
  suggestions: { id: string; department: DepartmentId }[] | null;
  onApplySuggestions: () => void;
}) {
  const counts = issues.reduce<Record<string, number>>((acc, i) => ((acc[i.status] = (acc[i.status] ?? 0) + 1), acc), {});
  const reportTotal = visible.reduce((s, i) => s + i.reportCount, 0);

  const toggleStatus = (s: (typeof ISSUE_STATUSES)[number]) => {
    const next = new Set(filters.statuses);
    if (next.has(s)) next.delete(s);
    else next.add(s);
    onFilters({ ...filters, statuses: next });
  };

  return (
    <section className={`${card} pointer-events-auto flex min-h-0 shrink-0 flex-col overflow-hidden`} style={{ width }}>
      <header className="flex flex-col gap-3 px-4 pb-3 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="m-0 text-[17px] font-semibold tracking-tight">{title}</h1>
            <p className="m-0 text-[12px] text-ink-3 tabular">
              {formatNumber(visible.length)} sorun · {formatNumber(reportTotal)} vatandaş ihbarı · {SORT_LABELS[sort.key]} göre sıralı
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {criticalNotStarted > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#fdeced] px-2.5 py-1 text-[12px] font-semibold text-[#c4343a]">
                <Dot color="var(--color-red)" size={7} />
                {criticalNotStarted} kritik sorun başlanmadı
              </span>
            )}
            {suggestions && <ApplySuggestions suggestions={suggestions} onApply={onApplySuggestions} />}
          </div>
        </div>

        <label className="flex h-10 items-center gap-2 rounded-xl border border-line bg-subtle px-3 focus-within:border-line-strong focus-within:bg-surface">
          <Search size={16} className="text-ink-3" />
          <input
            ref={searchRef}
            type="search"
            value={filters.query}
            onChange={(e) => onFilters({ ...filters, query: e.target.value })}
            placeholder="ID, açıklama veya kategori ara"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
            aria-label="Ara"
          />
          {filters.query ? (
            <button type="button" onClick={() => onFilters({ ...filters, query: '' })} className="text-ink-3 hover:text-ink" aria-label="Aramayı temizle">
              <X size={15} />
            </button>
          ) : (
            <Kbd>/</Kbd>
          )}
        </label>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Durum filtresi">
          {ISSUE_STATUSES.map((s) => {
            const on = filters.statuses.has(s);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                onClick={() => toggleStatus(s)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors ${
                  on ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink-2 hover:bg-hover'
                }`}
              >
                <Dot color={STATUS_COLORS[s]} size={7} />
                {STATUS_LABELS[s]}
                <span className={`tabular ${on ? 'text-white/70' : 'text-ink-3'}`}>{counts[s] ?? 0}</span>
              </button>
            );
          })}
        </div>
        {error && <p className="m-0 text-[12px] text-[#c4343a]">{error}</p>}
      </header>

      <div className="soft-scroll min-h-0 flex-1 overflow-auto">
        <IssueTable
          issues={visible}
          selectedId={selectedId}
          freshIds={freshIds}
          sort={sort}
          onSort={onSort}
          onSelect={onSelect}
          onHover={onHover}
          showDepartment={showDepartment}
        />
      </div>
    </section>
  );
}

/** Bulk-assign every open, unassigned issue in view to its suggested department, after a confirm. */
function ApplySuggestions({ suggestions, onApply }: { suggestions: { id: string; department: DepartmentId }[]; onApply: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc, true);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);

  const count = suggestions.length;
  const perDepartment = DEPARTMENT_IDS.map((d) => [d, suggestions.filter((x) => x.department === d).length] as const).filter(([, n]) => n > 0);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        disabled={count === 0}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={count === 0 ? 'Listede önerisi olan atanmamış iş yok' : 'Listedeki atanmamış işleri önerilen birimlere ata'}
        className={`${secondaryButton} h-8 px-3 text-[12.5px] disabled:cursor-not-allowed disabled:opacity-50`}
      >
        Önerileri uygula
        <span className="rounded-full bg-hover px-1.5 text-[11px] font-semibold tabular">{count}</span>
      </button>
      {open && count > 0 && (
        <div role="dialog" aria-label="Önerileri uygula" className={`${card} pop-in absolute right-0 top-[calc(100%+8px)] z-[20] w-[300px] p-4`}>
          <div className="text-[14px] font-semibold">{count} iş önerilen birime atanacak</div>
          <p className="m-0 mt-1 text-[12px] text-ink-3">
            Listede görünen, atanmamış açık işler. Durumları "Çalışılıyor" olur ve her birime bildirim gider.
          </p>
          <ul className="m-0 mt-3 flex list-none flex-col gap-1 p-0 text-[13px]">
            {perDepartment.map(([d, n]) => (
              <li key={d} className="flex justify-between gap-2">
                <span className="text-ink-2">{DEPARTMENT_LABELS[d]}</span>
                <span className="font-semibold tabular">{n}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setOpen(false)} className={secondaryButton}>Vazgeç</button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onApply();
              }}
              className={primaryButton}
            >
              Uygula
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
