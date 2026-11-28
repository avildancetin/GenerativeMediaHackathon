import type { RefObject } from 'react';
import { CATEGORY_IDS, ISSUE_STATUSES, type Issue, type Severity } from '../types/contract';
import { CATEGORY_LABELS, SEVERITY_COLORS, STATUS_LABELS } from '../lib/labels';
import { DEFAULT_FILTERS, type FilterState } from '../lib/filters';

function toggle<T>(set: Set<T>, v: T): Set<T> {
  const next = new Set(set);
  if (next.has(v)) next.delete(v);
  else next.add(v);
  return next;
}

const label = 'text-[11px] font-semibold uppercase tracking-wide text-ink-3';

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
    <aside className="flex flex-col gap-5 overflow-y-auto border-r border-line bg-panel px-3.5 py-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="search" className={label}>Search</label>
        <input
          id="search"
          ref={searchRef}
          type="search"
          value={value.query}
          onChange={(e) => onChange({ ...value, query: e.target.value })}
          placeholder="ID, description…   /"
          className="h-8 rounded-md border border-line-strong bg-panel px-2.5 outline-accent"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={label}>Status</span>
        <div className="flex flex-col gap-0.5">
          {ISSUE_STATUSES.map((s) => (
            <label key={s} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 hover:bg-panel-2">
              <input type="checkbox" checked={value.statuses.has(s)} onChange={() => onChange({ ...value, statuses: toggle(value.statuses, s) })} />
              {STATUS_LABELS[s]}
              <span className="ml-auto text-xs text-ink-3 tabular">{statusCounts[s] ?? 0}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={label}>Minimum severity</span>
        <div className="grid grid-cols-5 overflow-hidden rounded-md border border-line-strong">
          {([1, 2, 3, 4, 5] as Severity[]).map((s) => {
            const on = value.minSeverity === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => onChange({ ...value, minSeverity: s })}
                className={`h-7 border-r border-line text-xs last:border-r-0 ${on ? 'bg-accent-soft font-semibold text-accent' : 'bg-panel hover:bg-panel-2'}`}
                title={s === 1 ? 'All severities' : `Severity ${s} and above`}
              >
                <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: SEVERITY_COLORS[s] }} />
                {s === 1 ? 'All' : s === 5 ? '5' : `${s}+`}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className={label}>Category</span>
          <button
            type="button"
            className="text-xs text-accent"
            onClick={() => onChange({ ...value, categories: new Set(allCats ? [] : CATEGORY_IDS) })}
          >
            {allCats ? 'None' : 'All'}
          </button>
        </div>
        <div className="flex flex-col gap-0.5">
          {CATEGORY_IDS.map((c) => (
            <label key={c} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 hover:bg-panel-2">
              <input type="checkbox" checked={value.categories.has(c)} onChange={() => onChange({ ...value, categories: toggle(value.categories, c) })} />
              {CATEGORY_LABELS[c]}
              <span className="ml-auto text-xs text-ink-3 tabular">{categoryCounts[c] ?? 0}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onChange(DEFAULT_FILTERS)}
        className="h-8 rounded-md border border-line-strong bg-panel hover:bg-panel-2"
      >
        Reset filters
      </button>

      <div className="mt-auto flex flex-col gap-1 text-xs text-ink-3">
        <span className={label}>Keyboard</span>
        <span><Kbd>J</Kbd><Kbd>K</Kbd> move through list</span>
        <span><Kbd>Enter</Kbd> open · <Kbd>Esc</Kbd> close</span>
        <span><Kbd>/</Kbd> search</span>
      </div>
    </aside>
  );
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="mr-1 rounded border border-b-2 border-line-strong bg-panel-2 px-1.5 font-mono text-[11px] text-ink-2">{children}</kbd>
  );
}
