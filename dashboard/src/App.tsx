import { useEffect, useMemo, useRef, useState } from 'react';
import { useDashboard, useIssueDetail } from './hooks/useDashboard';
import { Filters } from './components/Filters';
import { IssueTable } from './components/IssueTable';
import { IssueMap, MapLegend } from './components/IssueMap';
import { IssueDrawer } from './components/IssueDrawer';
import { CommandBar } from './components/CommandBar';
import { SectionLabel } from './components/badges';
import { applyFilters, DEFAULT_FILTERS, sortIssues, type FilterState, type Sort, type SortKey } from './lib/filters';

const SORT_LABELS: Record<SortKey, string> = {
  priority: 'önceliğe',
  severity: 'öneme',
  reports: 'ihbar sayısına',
  age: 'bekleme süresine',
};

export default function App() {
  const { api, connection, issues, stats, error, lastUpdated, freshIds, setStatus } = useDashboard();
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<Sort>({ key: 'priority', dir: -1 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const visible = useMemo(() => sortIssues(applyFilters(issues, filters), sort), [issues, filters, sort]);
  const selected = issues.find((i) => i.id === selectedId) ?? null;
  const { detail, error: detailError } = useIssueDetail(api, drawerOpen ? selectedId : null, lastUpdated);
  const criticalNotStarted = issues.filter((i) => i.status === 'open' && i.severity >= 4).length;

  const open = (id: string) => {
    setSelectedId(id);
    setDrawerOpen(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.matches('input, select, textarea')) {
        if (e.key === 'Escape') target.blur();
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') {
        setDrawerOpen(false);
      } else if (e.key === 'Enter' && selectedId) {
        setDrawerOpen(true);
      } else if (['j', 'k', 'ArrowDown', 'ArrowUp'].includes(e.key) && visible.length) {
        e.preventDefault();
        const step = e.key === 'j' || e.key === 'ArrowDown' ? 1 : -1;
        const idx = visible.findIndex((i) => i.id === selectedId);
        const next = visible[Math.max(0, Math.min(visible.length - 1, idx + step))];
        setSelectedId(next.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, selectedId]);

  const reportTotal = visible.reduce((s, i) => s + i.reportCount, 0);

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <CommandBar stats={stats} connection={connection} error={error} lastUpdated={lastUpdated} criticalNotStarted={criticalNotStarted} />

      <div className="grid min-h-0 flex-1 grid-cols-[236px_minmax(620px,55%)_1fr]">
        <Filters issues={issues} value={filters} onChange={setFilters} searchRef={searchRef} />

        <section className="flex min-h-0 min-w-0 flex-col border-r border-frame bg-panel">
          <div className="flex h-9 shrink-0 items-center justify-between border-b border-line px-3">
            <span className="flex items-center gap-3">
              <SectionLabel>İş listesi</SectionLabel>
              <span className="font-mono text-[11px] text-ink-2 tabular">
                <b className="text-ink">{visible.length}</b> sorun · {reportTotal} ihbar · {SORT_LABELS[sort.key]} göre
              </span>
            </span>
            {error && <span className="font-mono text-[11px] text-danger">{error}</span>}
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <IssueTable
              issues={visible}
              selectedId={selectedId}
              freshIds={freshIds}
              sort={sort}
              onSort={setSort}
              onSelect={open}
              onHover={setHoveredId}
            />
          </div>
        </section>

        <section className="relative h-full min-h-0 w-full">
          <IssueMap issues={visible} selectedId={selectedId} hoveredId={hoveredId} drawerOpen={drawerOpen} onSelect={open} />
          <MapLegend />
          {drawerOpen && selected && (
            <IssueDrawer
              key={selected.id}
              issue={selected}
              detail={detail}
              error={detailError}
              onClose={() => setDrawerOpen(false)}
              onSetStatus={setStatus}
            />
          )}
        </section>
      </div>
    </div>
  );
}
