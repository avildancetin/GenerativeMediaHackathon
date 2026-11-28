import { useEffect, useRef } from 'react';
import type { Issue } from '../types/contract';
import { CATEGORY_LABELS } from '../lib/labels';
import { DEPARTMENT_LABELS, DEPARTMENT_SHORT, RETURN_REASON_LABELS, suggestFor } from '../lib/departments';
import type { ProposedIssueFields } from '../types/proposed';
import { formatAge, formatDateTime } from '../lib/format';
import type { Sort, SortKey } from '../lib/filters';
import { PriorityBadge, SeverityBadge, StatusBadge } from './badges';

const th = 'sticky top-0 z-[1] bg-surface px-2 py-2 text-left text-[11.5px] font-medium text-ink-3 whitespace-nowrap select-none';

export function IssueTable({ issues, selectedId, freshIds, sort, onSort, onSelect, onHover, showDepartment }: {
  issues: Issue[];
  selectedId: string | null;
  freshIds: Set<string>;
  sort: Sort;
  onSort: (s: Sort) => void;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  /** Admin only: the department column and "sent back" tags. */
  showDepartment: boolean;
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
          {showDepartment && <th className={th}>Birim</th>}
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
                  {showDepartment && <ReturnedTag issue={i} />}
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
              {showDepartment && <td className={`${cell} px-2`}><DepartmentCell issue={i} /></td>}
              <td className={`${cell} pl-2 pr-4`}><StatusBadge status={i.status} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Assigned department, or the suggestion in grey for open, unassigned issues. */
function DepartmentCell({ issue }: { issue: Issue }) {
  const assigned = (issue as Issue & ProposedIssueFields).assignedTo;
  if (assigned) {
    return <span className="whitespace-nowrap text-[12.5px] font-medium" title={DEPARTMENT_LABELS[assigned]}>{DEPARTMENT_SHORT[assigned]}</span>;
  }
  const suggested = issue.status === 'dismissed' ? null : suggestFor(issue);
  if (!suggested) return <span className="text-ink-3">—</span>;
  return (
    <span className="whitespace-nowrap text-[12px] text-ink-3" title={`Atanmamış · Öneri: ${DEPARTMENT_LABELS[suggested]}`}>
      Öneri: {DEPARTMENT_SHORT[suggested]}
    </span>
  );
}

function ReturnedTag({ issue }: { issue: Issue }) {
  const { returned, assignedTo } = issue as Issue & ProposedIssueFields;
  if (!returned || assignedTo || issue.status !== 'open') return null;
  const cannot = returned.reason === 'cannot_repair';
  return (
    <span
      className={`rounded-full px-1.5 py-px text-[10px] font-semibold ${cannot ? 'bg-[#fdeced] text-[#c4343a]' : 'bg-[#fff4e5] text-[#a65d0a]'}`}
      title={`${DEPARTMENT_LABELS[returned.department]} · ${RETURN_REASON_LABELS[returned.reason]}`}
    >
      {cannot ? 'Onarılamadı' : 'Geri gönderildi'}
    </span>
  );
}
