import { useEffect, useRef } from 'react';
import type { Issue } from '../types/contract';
import { CATEGORY_LABELS } from '../lib/labels';
import { formatAge, formatDateTime } from '../lib/format';
import type { Sort, SortKey } from '../lib/filters';
import { PriorityBadge, SeverityBadge, StatusBadge } from './badges';

const th = 'sticky top-0 z-[1] bg-surface px-2 py-2 text-left text-[11.5px] font-medium text-ink-3 whitespace-nowrap select-none';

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
    return <div className="p-10 text-center text-ink-3">Filtrelere uyan sorun yok.</div>;
  }

  return (
    <table className="w-full border-separate border-spacing-0">
      <thead>
        <tr>
          {sortable('priority', 'Öncelik', 'pl-4')}
          <th className={`${th} w-full`}>Sorun</th>
          {sortable('severity', 'Önem')}
          {sortable('reports', 'İhbar', 'text-right')}
          {sortable('age', 'Süre', 'text-right')}
          <th className={`${th} pr-4`}>Durum</th>
        </tr>
      </thead>
      <tbody ref={body} onMouseLeave={() => onHover(null)}>
        {issues.map((i) => {
          const selected = i.id === selectedId;
          const cell = `border-t border-line/70 py-2.5 ${selected ? 'bg-selected' : 'group-hover:bg-subtle'}`;
          return (
            <tr
              key={i.id}
              data-id={i.id}
              onClick={() => onSelect(i.id)}
              onMouseEnter={() => onHover(i.id)}
              aria-selected={selected}
              className={`group cursor-pointer ${freshIds.has(i.id) ? 'row-fresh' : ''}`}
            >
              <td className={`${cell} pl-4 pr-2`} style={selected ? { boxShadow: 'inset 3px 0 0 var(--color-primary)' } : undefined}>
                <PriorityBadge score={i.priorityScore} />
              </td>
              <td className={`${cell} max-w-0 px-2`}>
                <div className="flex items-center gap-1.5 whitespace-nowrap font-semibold">
                  {CATEGORY_LABELS[i.category]}
                  {freshIds.has(i.id) && (
                    <span className="rounded-full bg-orange px-1.5 py-px text-[10px] font-semibold text-white">Yeni ihbar</span>
                  )}
                </div>
                <div className="truncate text-[12px] text-ink-3">{i.description}</div>
              </td>
              <td className={`${cell} px-2`}><SeverityBadge severity={i.severity} showLabel={false} /></td>
              <td className={`${cell} px-2 text-right font-medium tabular`}>{i.reportCount}</td>
              <td className={`${cell} px-2 text-right text-ink-2 tabular`} title={formatDateTime(i.createdAt)}>
                {formatAge(i.createdAt)}
              </td>
              <td className={`${cell} pl-2 pr-4`}><StatusBadge status={i.status} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
