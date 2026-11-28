import { useEffect, useMemo, useRef, useState } from 'react';
import { useDashboard, useIssueDetail } from './hooks/useDashboard';
import { SideRail } from './components/SideRail';
import { FilterPanel } from './components/Filters';
import { Worklist } from './components/Worklist';
import { IssueMap, MapLegend, type MapInsets } from './components/IssueMap';
import { DRAWER_WIDTH, IssueDrawer } from './components/IssueDrawer';
import { applyFilters, DEFAULT_FILTERS, sortIssues, type FilterState, type Sort } from './lib/filters';
import { CATEGORY_IDS, type Issue } from './types/contract';
import { LoginScreen } from './components/LoginScreen';
import { canManageAccounts, departmentOf, loadSession, signOut, type Session } from './auth/session';
import { AccountsPanel } from './components/AccountsPanel';
import { setUnauthorizedHandler } from './api/client';
import { DEPARTMENT_LABELS, suggestFor } from './lib/departments';
import type { DepartmentId, ProposedIssueFields } from './types/proposed';

const GAP = 16;
const LIST_WIDTH = 720;
const FILTER_WIDTH = 272;

function countActiveFilters(f: FilterState): number {
  const statusesDefault =
    f.statuses.size === DEFAULT_FILTERS.statuses.size && [...f.statuses].every((s) => DEFAULT_FILTERS.statuses.has(s));
  return [f.query.trim() !== '', !statusesDefault, f.categories.size !== CATEGORY_IDS.length, f.minSeverity > 1, f.departments.size !== DEFAULT_FILTERS.departments.size].filter(Boolean).length;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [notice, setNotice] = useState<string | null>(null);

  const end = (message: string | null) => {
    signOut(session);
    setSession(null);
    setNotice(message);
  };

  // The backend rejected our token (expired, revoked, password reset): back to the login screen.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut();
      setSession(null);
      setNotice('Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  if (!session) {
    return (
      <LoginScreen
        notice={notice}
        onSignedIn={(s) => {
          setNotice(null);
          setSession(s);
        }}
      />
    );
  }
  return (
    <Console
      session={session}
      onSignOut={() => end(null)}
      onNeedsBackendLogin={() => end('Sunucu bağlantısı kuruldu. Belediye hesabınızla tekrar giriş yapın.')}
    />
  );
}

/** The signed-in console. Data loading and polling start only once this mounts. */
function Console({ session, onSignOut, onNeedsBackendLogin }: { session: Session; onSignOut: () => void; onNeedsBackendLogin: () => void }) {
  const department = departmentOf(session);
  const admin = department === null;
  const listWidth = admin ? LIST_WIDTH : 640;
  const {
    api, connection, live, actionError, clearActionError, issues, stats, error, lastUpdated, freshIds, notifications,
    setStatus, setSeverity, dismiss, assign, assignMany, departmentAction, markRead,
  } = useDashboard(department ?? 'admin');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [accountsOpen, setAccountsOpen] = useState(false);

  // A demo (fixture) session cannot act on the real backend: it has no token. Ask for a real login.
  useEffect(() => {
    if (connection?.mode === 'api' && !session.token) onNeedsBackendLogin();
  }, [connection, session.token, onNeedsBackendLogin]);
  const [sort, setSort] = useState<Sort>({ key: 'priority', dir: -1 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const visible = useMemo(() => sortIssues(applyFilters(issues, filters), sort), [issues, filters, sort]);
  const selected = issues.find((i) => i.id === selectedId) ?? null;
  const { detail, error: detailError } = useIssueDetail(api, drawerOpen ? selectedId : null, lastUpdated);
  // Open, unassigned issues in the current view that have a suggested department.
  const suggestions = useMemo(() => {
    if (!admin || !api?.supportsAssignment) return [];
    return visible.flatMap((i) => {
      // Issues a department sent back need a person's decision, so bulk apply leaves them out.
      const fields = i as Issue & ProposedIssueFields;
      const department = fields.assignedTo || fields.returned ? null : i.status === 'open' ? suggestFor(i) : null;
      return department ? [{ id: i.id, department: department as DepartmentId }] : [];
    });
  }, [visible, admin, api]);
  const criticalNotStarted = issues.filter((i) => i.status === 'open' && i.severity >= 4).length;
  const showDrawer = drawerOpen && !!selected;

  const insets: MapInsets = useMemo(
    () => ({
      left: GAP + (filtersOpen ? FILTER_WIDTH + GAP : 0) + (listOpen ? listWidth + GAP : 0),
      right: showDrawer ? DRAWER_WIDTH + GAP * 2 : 0,
    }),
    [filtersOpen, listOpen, showDrawer, listWidth],
  );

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
        setListOpen(true);
        requestAnimationFrame(() => searchRef.current?.focus());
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

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      <SideRail
        listOpen={listOpen}
        filtersOpen={filtersOpen}
        activeFilters={countActiveFilters(filters)}
        onToggleList={() => setListOpen((o) => !o)}
        onToggleFilters={() => setFiltersOpen((o) => !o)}
        stats={stats}
        connection={connection}
        error={error}
        lastUpdated={lastUpdated}
        session={session}
        onSignOut={onSignOut}
        notifications={notifications}
        onMarkRead={markRead}
        onOpenIssue={open}
        live={live}
        onOpenAccounts={canManageAccounts(session) ? () => setAccountsOpen(true) : undefined}
      />
      {actionError && (
        <div role="alert" className="pop-in fixed bottom-6 left-1/2 z-[1300] flex max-w-[520px] -translate-x-1/2 items-start gap-3 rounded-xl bg-[#2a1214] px-4 py-3 text-[13px] text-white shadow-float">
          <span className="min-w-0 flex-1"><b className="font-semibold">İşlem tamamlanamadı.</b> {actionError}</span>
          <button type="button" onClick={clearActionError} className="shrink-0 text-white/70 hover:text-white" aria-label="Kapat">✕</button>
        </div>
      )}
      {accountsOpen && api && <AccountsPanel api={api} currentEmail={session.email} onClose={() => setAccountsOpen(false)} />}

      <main className="relative min-w-0 flex-1">
        <IssueMap issues={visible} selectedId={selectedId} hoveredId={hoveredId} insets={insets} onSelect={open} />

        <div className="pointer-events-none absolute inset-y-4 left-4 z-[700] flex gap-4">
          {filtersOpen && <FilterPanel issues={issues} value={filters} onChange={setFilters} onClose={() => setFiltersOpen(false)} showDepartments={admin} />}
          {listOpen && (
            <Worklist
              issues={issues}
              visible={visible}
              filters={filters}
              onFilters={setFilters}
              sort={sort}
              onSort={setSort}
              selectedId={selectedId}
              freshIds={freshIds}
              onSelect={open}
              onHover={setHoveredId}
              searchRef={searchRef}
              criticalNotStarted={criticalNotStarted}
              error={error}
              title={admin ? 'İş listesi' : `${DEPARTMENT_LABELS[department]} · iş listesi`}
              width={listWidth}
              showDepartment={admin}
              suggestions={admin && api?.supportsAssignment ? suggestions : null}
              onApplySuggestions={() => assignMany(suggestions)}
            />
          )}
        </div>

        {/* The legend sits where the issue card opens, so it steps aside while the card is shown. */}
        {!showDrawer && <MapLegend right={insets.right} />}

        {showDrawer && api && (
          <IssueDrawer
            api={api}
            key={selected.id}
            issue={selected}
            detail={detail}
            error={detailError}
            onClose={() => setDrawerOpen(false)}
            onSetStatus={setStatus}
            onSetSeverity={setSeverity}
            onDismiss={dismiss}
            onAssign={assign}
            department={department}
            onDepartmentAction={departmentAction}
            canOverrideSeverity={session.userRole !== 'staff'}
          />
        )}
      </main>
    </div>
  );
}
