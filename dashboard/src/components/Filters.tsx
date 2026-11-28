import type { RefObject } from 'react';
import { CATEGORY_IDS, ISSUE_STATUSES, type Issue, type Severity } from '../types/contract';
import { CATEGORY_LABELS, SEVERITY_COLORS, STATUS_LABELS } from '../lib/labels';
import { DEFAULT_FILTERS, type FilterState } from '../lib/filters';
import { Kbd, SectionLabel } from './badges';

function toggle<T>(set: Set<T>, v: T): Set<T> {
  const next = new Set(set);
  if (next.has(v)) next.delete(v);
  else next.add(v);
  return next;
}

const row = 'flex cursor-pointer items-center gap-2 px-1 py-[3px] hover:bg-hover';
const count = 'ml-auto font-mono text-[11px] text-ink-3 tabular';

export function Filters({ issues, value, onChange, searchRef }: {
  issues: Issue[];
  value: FilterState;
  onChange: (f: FilterState) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  const countBy = <K extends string>(key: (i: Issue) => K) =>
    issues.reduce<Record<string, number>>((acc, i) => ((acc[key(i)] = (acc[key(i)] ?? 0) + 1), acc), {});
  const statusCounts = countBy((i) => i.status);
  const categoryCounts = countBy((i) => i.category);
  const allCats = value.categories.size === CATEGORY_IDS.length;

  return (
    <aside className="flex flex-col overflow-y-auto border-r border-frame bg-panel">
      <div className="flex flex-col gap-1.5 border-b border-line px-3.5 py-3">
        <label htmlFor="search"><SectionLabel>Ara</SectionLabel></label>
        <div className="flex h-8 items-stretch border border-frame bg-panel focus-within:outline-2 focus-within:outline-accent">
          <input
            id="search"
            ref={searchRef}
            type="search"
            value={value.query}
            onChange={(e) => onChange({ ...value, query: e.target.value })}
            placeholder="ID, açıklama, kategori…"
            className="min-w-0 flex-1 bg-transparent px-2 outline-none placeholder:text-ink-3"
          />
          <span className="grid place-items-center border-l border-line px-1.5"><Kbd>/</Kbd></span>
        </div>
      </div>

      <div className="flex flex-col gap-1.5 border-b border-line px-3.5 py-3">
        <SectionLabel>Durum</SectionLabel>
        <div className="flex flex-col">
          {ISSUE_STATUSES.map((s) => (
            <label key={s} className={row}>
              <input type="checkbox" className="tac-check" checked={value.statuses.has(s)} onChange={() => onChange({ ...value, statuses: toggle(value.statuses, s) })} />
              {STATUS_LABELS[s]}
              <span className={count}>{statusCounts[s] ?? 0}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5 border-b border-line px-3.5 py-3">
        <SectionLabel>Minimum önem</SectionLabel>
        <div className="grid grid-cols-5 border border-frame" role="radiogroup" aria-label="Minimum önem">
          {([1, 2, 3, 4, 5] as Severity[]).map((s) => {
            const on = value.minSeverity === s;
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange({ ...value, minSeverity: s })}
                className={`flex h-8 items-center justify-center gap-1 border-r border-frame font-mono text-[11px] font-semibold last:border-r-0 ${on ? 'bg-ink text-panel' : 'bg-panel text-ink hover:bg-hover'}`}
                title={s === 1 ? 'Tüm önem seviyeleri' : `Önem ${s} ve üstü`}
              >
                {s > 1 && <i className="inline-block h-2 w-2" style={{ background: SEVERITY_COLORS[s] }} />}
                {s === 1 ? 'Tümü' : s === 5 ? '5' : `${s}+`}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5 border-b border-line px-3.5 py-3">
        <div className="flex items-center justify-between">
          <SectionLabel>Kategori</SectionLabel>
          <button
            type="button"
            className="font-mono text-[10px] font-semibold uppercase tracking-widest text-accent hover:underline"
            onClick={() => onChange({ ...value, categories: new Set(allCats ? [] : CATEGORY_IDS) })}
          >
            {allCats ? 'Hiçbiri' : 'Tümü'}
          </button>
        </div>
        <div className="flex flex-col">
          {CATEGORY_IDS.map((c) => (
            <label key={c} className={row}>
              <input type="checkbox" className="tac-check" checked={value.categories.has(c)} onChange={() => onChange({ ...value, categories: toggle(value.categories, c) })} />
              <span className="truncate">{CATEGORY_LABELS[c]}</span>
              <span className={count}>{categoryCounts[c] ?? 0}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="border-b border-line px-3.5 py-3">
        <button
          type="button"
          onClick={() => onChange(DEFAULT_FILTERS)}
          className="h-8 w-full border border-frame bg-panel font-mono text-[11px] font-semibold uppercase tracking-widest hover:bg-ink hover:text-panel"
        >
          Filtreleri sıfırla
        </button>
      </div>

      <div className="mt-auto flex flex-col gap-1.5 border-t border-line px-3.5 py-3 text-xs text-ink-2">
        <SectionLabel>Klavye</SectionLabel>
        <span className="flex items-center"><Kbd>J</Kbd><Kbd>K</Kbd><span className="ml-1">listede gezin</span></span>
        <span className="flex items-center"><Kbd>Enter</Kbd><span className="mr-2">aç</span><Kbd>Esc</Kbd><span>kapat</span></span>
        <span className="flex items-center"><Kbd>/</Kbd><span className="ml-1">ara</span></span>
      </div>
    </aside>
  );
}
