import { useEffect, useMemo, useRef, useState } from 'react';
import { useDashboard, useIssueDetail } from './hooks/useDashboard';
import { Filters } from './components/Filters';
import { IssueTable } from './components/IssueTable';
import { applyFilters, DEFAULT_FILTERS, sortIssues, type FilterState, type Sort } from './lib/filters';
import { IssueMap, MapLegend } from './components/IssueMap';
import { IssueDrawer } from './components/IssueDrawer';
import { StatsStrip } from './components/StatsStrip';
import { API_URL } from './api/client';
import { formatAgo } from './lib/format';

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
    <div className="flex h-full flex-col">
      <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-line bg-panel px-4">
        <div className="flex items-center gap-2.5 text-sm">
          <img src="/favicon.svg" alt="" className="h-[22px] w-[22px]" />
          <strong>CivicLens</strong>
          <span className="text-ink-3">/</span>
          <span className="text-ink-2">Municipal console</span>
        </div>
        <ConnectionPill mode={connection?.mode ?? null} pipelineMode={connection?.health?.pipelineMode} error={error} lastUpdated={lastUpdated} />
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[236px_1fr]">
        <Filters issues={issues} value={filters} onChange={setFilters} searchRef={searchRef} />

        <main className="flex min-h-0 min-w-0 flex-col">
          <StatsStrip stats={stats} criticalUnassigned={criticalNotStarted} />

          <div className="grid min-h-0 flex-1 grid-cols-[minmax(620px,55%)_1fr]">
            <section className="flex min-h-0 flex-col border-r border-line bg-panel">
              <div className="flex items-center justify-between border-b border-line px-3.5 py-2 text-xs text-ink-2">
                <span>
                  <b className="text-ink">{visible.length}</b> issues · {reportTotal} citizen reports · ranked by {sort.key}
                </span>
                {error && <span className="text-bad">{error}</span>}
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

            <section className="relative min-h-0">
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
        </main>
      </div>
    </div>
  );
}

function ConnectionPill({ mode, pipelineMode, error, lastUpdated }: {
  mode: 'api' | 'fixtures' | null;
  pipelineMode?: 'fal' | 'mock';
  error: string | null;
  lastUpdated: number | null;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const dot = error ? 'bg-bad' : mode === 'api' ? 'bg-ok' : 'bg-warn';
  const label = !mode
    ? 'Connecting…'
    : mode === 'api'
      ? `Live API · ${pipelineMode === 'fal' ? 'fal pipeline' : 'mock pipeline'}`
      : 'Fixtures · backend offline';
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border border-line bg-panel-2 px-2.5 py-1 text-xs text-ink-2"
      title={mode === 'api' ? API_URL : `No backend at ${API_URL}; showing built-in fixture data`}
    >
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
      {lastUpdated && <span className="text-ink-3">· updated {formatAgo(new Date(lastUpdated).toISOString())}</span>}
    </span>
  );
}
