import { useEffect, useRef } from 'react';
import type { Issue } from '../types/contract';
import { CATEGORY_LABELS } from '../lib/labels';
import { formatAge, formatDateTime } from '../lib/format';
import type { Sort, SortKey } from '../lib/filters';
import { PriorityBar, SeverityBadge, StatusBadge } from './badges';

const th = 'sticky top-0 z-[1] border-b border-line bg-panel-2 px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-ink-3 whitespace-nowrap select-none';

export function IssueTable({ issues, selectedId, freshIds, sort, onSort, onSelect, onHover }: {
  issues: Issue[];
  selectedId: string | null;
  freshIds: Set<string>;
  sort: Sort;
  onSort: (s: Sort) => void;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const body = useRef<HTMLTableSectionElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    body.current?.querySelector(`[data-id="${CSS.escape(selectedId)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  const sortable = (key: SortKey, label: string, align = '') => {
    const active = sort.key === key;
    return (
      <th
        className={`${th} cursor-pointer hover:text-ink ${align} ${active ? 'text-ink' : ''}`}
        onClick={() => onSort(active ? { key, dir: (sort.dir * -1) as 1 | -1 } : { key, dir: -1 })}
        aria-sort={active ? (sort.dir === -1 ? 'descending' : 'ascending') : 'none'}
      >
        {label}
        {active ? (sort.dir === -1 ? ' ↓' : ' ↑') : ''}
      </th>
    );
  };

  if (!issues.length) {
    return <div className="p-10 text-center text-ink-3">No issues match these filters.</div>;
  }

  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          <th className={`${th} w-9`}>#</th>
          {sortable('priority', 'Priority')}
          <th className={`${th} w-full`}>Issue</th>
          {sortable('severity', 'Severity')}
          {sortable('reports', 'Reports', 'text-right')}
          {sortable('age', 'Age', 'text-right')}
          <th className={th}>Status</th>
        </tr>
      </thead>
      <tbody ref={body} onMouseLeave={() => onHover(null)}>
        {issues.map((i, idx) => {
          const selected = i.id === selectedId;
          return (
            <tr
              key={i.id}
              data-id={i.id}
              onClick={() => onSelect(i.id)}
              onMouseEnter={() => onHover(i.id)}
              className={`cursor-pointer border-b border-line ${selected ? 'bg-accent-soft shadow-[inset_3px_0_0_var(--color-accent)]' : 'hover:bg-panel-2'} ${freshIds.has(i.id) ? 'row-fresh' : ''}`}
            >
              <td className="px-2 py-2 text-ink-3 tabular">{idx + 1}</td>
              <td className="w-24 px-2 py-2"><PriorityBar score={i.priorityScore} /></td>
              <td className="max-w-0 px-2 py-2">
                <div className="flex items-center gap-1.5 whitespace-nowrap font-medium">
                  {CATEGORY_LABELS[i.category]}
                  {freshIds.has(i.id) && <span className="rounded bg-[#fff3c4] px-1 text-[10px] font-semibold text-warn">NEW REPORT</span>}
                </div>
                <div className="truncate text-xs text-ink-2">{i.description}</div>
              </td>
              <td className="px-2 py-2"><SeverityBadge severity={i.severity} /></td>
              <td className="px-2 py-2 text-right tabular">{i.reportCount}</td>
              <td className="px-2 py-2 text-right tabular" title={formatDateTime(i.createdAt)}>{formatAge(i.createdAt)}</td>
              <td className="px-2 py-2"><StatusBadge status={i.status} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
