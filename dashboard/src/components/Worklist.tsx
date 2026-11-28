import type { RefObject } from 'react';
import { Search, X } from 'lucide-react';
import { ISSUE_STATUSES, type Issue } from '../types/contract';
import { STATUS_COLORS, STATUS_LABELS } from '../lib/labels';
import type { FilterState, Sort, SortKey } from '../lib/filters';
import { card } from '../lib/ui';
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
export function Worklist({ issues, visible, filters, onFilters, sort, onSort, selectedId, freshIds, onSelect, onHover, searchRef, criticalNotStarted, error }: {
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
    <section className={`${card} pointer-events-auto flex min-h-0 w-[640px] shrink-0 flex-col overflow-hidden`}>
      <header className="flex flex-col gap-3 px-4 pb-3 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="m-0 text-[17px] font-semibold tracking-tight">İş listesi</h1>
            <p className="m-0 text-[12px] text-ink-3 tabular">
              {formatNumber(visible.length)} sorun · {formatNumber(reportTotal)} vatandaş ihbarı · {SORT_LABELS[sort.key]} göre sıralı
            </p>
          </div>
          {criticalNotStarted > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#fdeced] px-2.5 py-1 text-[12px] font-semibold text-[#c4343a]">
              <Dot color="var(--color-red)" size={7} />
              {criticalNotStarted} kritik sorun başlanmadı
            </span>
          )}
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
        />
      </div>
    </section>
  );
}
