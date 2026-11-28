import { useEffect, useRef } from 'react';
import type { Issue } from '../types/contract';
import { CATEGORY_LABELS } from '../lib/labels';
import { formatAge, formatDateTime } from '../lib/format';
import type { Sort, SortKey } from '../lib/filters';
import { PriorityBadge, SeverityBadge, StatusBadge } from './badges';

const th =
  'sticky top-0 z-[1] border-b border-frame bg-panel px-2 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-ink-2 whitespace-nowrap select-none';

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
        className={`${th} cursor-pointer hover:text-ink ${align} ${active ? 'text-accent' : ''}`}
        onClick={() => onSort(active ? { key, dir: (sort.dir * -1) as 1 | -1 } : { key, dir: -1 })}
        aria-sort={active ? (sort.dir === -1 ? 'descending' : 'ascending') : 'none'}
      >
        {label}
        {active ? (sort.dir === -1 ? ' ↓' : ' ↑') : ''}
      </th>
    );
  };

  if (!issues.length) {
    return <div className="p-10 text-center font-mono text-xs uppercase tracking-widest text-ink-3">Filtrelere uyan sorun yok</div>;
  }

  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          {sortable('priority', 'Öncelik', 'pl-3')}
          <th className={`${th} w-full`}>Sorun</th>
          {sortable('severity', 'Önem')}
          {sortable('reports', 'İhbar', 'text-right')}
          {sortable('age', 'Süre', 'text-right')}
          <th className={`${th} pr-3`}>Durum</th>
        </tr>
      </thead>
      <tbody ref={body} onMouseLeave={() => onHover(null)}>
        {issues.map((i) => {
          const selected = i.id === selectedId;
          return (
            <tr
              key={i.id}
              data-id={i.id}
              onClick={() => onSelect(i.id)}
              onMouseEnter={() => onHover(i.id)}
              aria-selected={selected}
              className={`cursor-pointer border-b border-line ${selected ? 'bg-selected' : 'hover:bg-hover'} ${freshIds.has(i.id) ? 'row-fresh' : ''}`}
            >
              <td className={`border-l-4 py-2 pl-2 pr-2 ${selected ? 'border-l-accent' : 'border-l-transparent'}`}>
                <PriorityBadge score={i.priorityScore} />
              </td>
              <td className="max-w-0 px-2 py-2">
                <div className="flex items-center gap-1.5 whitespace-nowrap font-semibold">
                  {CATEGORY_LABELS[i.category]}
                  {freshIds.has(i.id) && (
                    <span className="bg-accent px-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-white">Yeni ihbar</span>
                  )}
                </div>
                <div className="truncate text-xs text-ink-2">{i.description}</div>
              </td>
              <td className="px-2 py-2"><SeverityBadge severity={i.severity} /></td>
              <td className="px-2 py-2 text-right font-mono text-[13px] tabular">{i.reportCount}</td>
              <td className="px-2 py-2 text-right font-mono text-[12px] text-ink-2 tabular" title={formatDateTime(i.createdAt)}>
                {formatAge(i.createdAt)}
              </td>
              <td className="py-2 pl-2 pr-3"><StatusBadge status={i.status} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
