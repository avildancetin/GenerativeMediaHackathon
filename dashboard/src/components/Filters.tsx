import { X } from 'lucide-react';
import { CATEGORY_IDS, type Issue, type Severity } from '../types/contract';
import { CATEGORY_LABELS, SEVERITY_COLORS } from '../lib/labels';
import { DEFAULT_FILTERS, DEPARTMENT_FILTERS, type DepartmentFilter, type FilterState } from '../lib/filters';
import { DEPARTMENT_LABELS } from '../lib/departments';
import type { ProposedIssueFields } from '../types/proposed';
import { card, iconButton, secondaryButton } from '../lib/ui';
import { Dot, SectionLabel } from './badges';

/** Floating filter panel opened from the rail. Status filters live as chips in the worklist. */
export function FilterPanel({ issues, value, onChange, onClose, showDepartments }: {
  issues: Issue[];
  value: FilterState;
  onChange: (f: FilterState) => void;
  onClose: () => void;
  showDepartments: boolean;
}) {
  const categoryCounts = issues.reduce<Record<string, number>>((acc, i) => ((acc[i.category] = (acc[i.category] ?? 0) + 1), acc), {});
  const allCats = value.categories.size === CATEGORY_IDS.length;
  const deptCounts = issues.reduce<Record<string, number>>((acc, i) => {
    const d = (i as Issue & ProposedIssueFields).assignedTo ?? 'unassigned';
    acc[d] = (acc[d] ?? 0) + 1;
    return acc;
  }, {});
  const allDepts = value.departments.size === DEPARTMENT_FILTERS.length;
  const toggleDept = (d: DepartmentFilter) => {
    const next = new Set(value.departments);
    if (next.has(d)) next.delete(d);
    else next.add(d);
    onChange({ ...value, departments: next });
  };

  const toggleCat = (c: (typeof CATEGORY_IDS)[number]) => {
    const next = new Set(value.categories);
    if (next.has(c)) next.delete(c);
    else next.add(c);
    onChange({ ...value, categories: next });
  };

  return (
    <aside className={`${card} pop-in pointer-events-auto flex w-[272px] shrink-0 flex-col overflow-hidden`} aria-label="Filtreler">
      <header className="flex items-center justify-between px-4 pb-2 pt-3">
        <h2 className="m-0 text-[15px] font-semibold">Filtreler</h2>
        <button type="button" className={iconButton} onClick={onClose} aria-label="Filtreleri kapat">
          <X size={17} />
        </button>
      </header>

      <div className="soft-scroll flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4">
        <div className="flex flex-col gap-2">
          <SectionLabel>Minimum önem</SectionLabel>
          <div className="grid grid-cols-5 gap-1 rounded-xl bg-hover p-1" role="radiogroup" aria-label="Minimum önem">
            {([1, 2, 3, 4, 5] as Severity[]).map((s) => {
              const on = value.minSeverity === s;
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onChange({ ...value, minSeverity: s })}
                  className={`flex h-8 items-center justify-center gap-1 rounded-lg text-[12px] font-semibold transition-colors ${
                    on ? 'bg-surface text-ink shadow-soft' : 'text-ink-2 hover:text-ink'
                  }`}
                  title={s === 1 ? 'Tüm önem seviyeleri' : `Önem ${s} ve üstü`}
                >
                  {s > 1 && <Dot color={SEVERITY_COLORS[s]} size={6} />}
                  {s === 1 ? 'Tümü' : s === 5 ? '5' : `${s}+`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <SectionLabel>Kategori</SectionLabel>
            <button
              type="button"
              className="text-[12px] font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline"
              onClick={() => onChange({ ...value, categories: new Set(allCats ? [] : CATEGORY_IDS) })}
            >
              {allCats ? 'Hiçbiri' : 'Tümünü seç'}
            </button>
          </div>
          <div className="flex flex-col gap-0.5">
            {CATEGORY_IDS.map((c) => (
              <label key={c} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-hover">
                <input type="checkbox" className="soft-check" checked={value.categories.has(c)} onChange={() => toggleCat(c)} />
                <span className="truncate">{CATEGORY_LABELS[c]}</span>
                <span className="ml-auto text-[12px] text-ink-3 tabular">{categoryCounts[c] ?? 0}</span>
              </label>
            ))}
          </div>
        </div>

        {showDepartments && <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <SectionLabel>Sorumlu birim</SectionLabel>
            <button
              type="button"
              className="text-[12px] font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline"
              onClick={() => onChange({ ...value, departments: new Set(allDepts ? [] : DEPARTMENT_FILTERS) })}
            >
              {allDepts ? 'Hiçbiri' : 'Tümünü seç'}
            </button>
          </div>
          <div className="flex flex-col gap-0.5">
            {DEPARTMENT_FILTERS.map((d) => (
              <label key={d} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-hover">
                <input type="checkbox" className="soft-check" checked={value.departments.has(d)} onChange={() => toggleDept(d)} />
                <span className={`truncate ${d === 'unassigned' ? 'font-medium' : ''}`}>{d === 'unassigned' ? 'Atanmamış' : DEPARTMENT_LABELS[d]}</span>
                <span className="ml-auto text-[12px] text-ink-3 tabular">{deptCounts[d] ?? 0}</span>
              </label>
            ))}
          </div>
        </div>}
      </div>

      <footer className="border-t border-line p-3">
        <button type="button" onClick={() => onChange(DEFAULT_FILTERS)} className={`${secondaryButton} w-full`}>
          Filtreleri sıfırla
        </button>
      </footer>
    </aside>
  );
}
