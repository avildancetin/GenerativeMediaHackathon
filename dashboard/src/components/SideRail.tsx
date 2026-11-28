import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Activity, Keyboard, LayoutList, LogOut, MapPinned, SlidersHorizontal, UserRound } from 'lucide-react';
import { API_URL, type Connection } from '../api/client';
import type { Stats, User } from '../types/contract';
import { formatAgo, formatMs, formatNumber, formatUsd, percent } from '../lib/format';
import { card, secondaryButton } from '../lib/ui';
import { Kbd, SectionLabel } from './badges';

type PopoverId = 'system' | 'keys' | 'user';

/** Slim icon rail on the left: panel toggles on top, system status and help below. */
export function SideRail({ user, onLogout, listOpen, filtersOpen, activeFilters, onToggleList, onToggleFilters, stats, connection, error, lastUpdated }: {
  user: User | null;
  onLogout: () => void;
  listOpen: boolean;
  filtersOpen: boolean;
  activeFilters: number;
  onToggleList: () => void;
  onToggleFilters: () => void;
  stats: Stats | null;
  connection: Connection | null;
  error: string | null;
  lastUpdated: number | null;
}) {
  const [popover, setPopover] = useState<PopoverId | null>(null);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!popover) return;
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setPopover(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setPopover(null);
      }
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc, true);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc, true);
    };
  }, [popover]);

  const toggle = (id: PopoverId) => setPopover((p) => (p === id ? null : id));
  const mode = connection?.mode ?? null;
  const statusDot = error ? 'var(--color-red)' : mode === 'api' ? 'var(--color-green)' : 'var(--color-amber)';

  return (
    <nav ref={root} className="relative z-[1100] flex w-[64px] shrink-0 flex-col items-center gap-1.5 border-r border-line bg-surface py-3" aria-label="Ana menü">
      <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-primary text-white" title="CivicLens · Belediye konsolu">
        <MapPinned size={19} strokeWidth={2} />
      </div>

      <RailButton label="İş listesi" active={listOpen} onClick={onToggleList}>
        <LayoutList size={19} />
      </RailButton>
      <RailButton label="Filtreler" active={filtersOpen} onClick={onToggleFilters} badge={activeFilters || undefined}>
        <SlidersHorizontal size={19} />
      </RailButton>

      <div className="relative">
        <RailButton label="Sistem durumu" active={popover === 'system'} onClick={() => toggle('system')} dot={statusDot}>
          <Activity size={19} />
        </RailButton>
        {popover === 'system' && (
          <Popover title="Sistem durumu">
            <SystemStatus stats={stats} connection={connection} error={error} lastUpdated={lastUpdated} />
          </Popover>
        )}
      </div>

      <div className="flex-1" />

      <div className="relative">
        <RailButton label="Klavye kısayolları" active={popover === 'keys'} onClick={() => toggle('keys')}>
          <Keyboard size={19} />
        </RailButton>
        {popover === 'keys' && (
          <Popover title="Klavye kısayolları" bottom>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[13px]">
              <Shortcut keys={['J', 'K']}>Listede aşağı / yukarı</Shortcut>
              <Shortcut keys={['Enter']}>Seçili sorunu aç</Shortcut>
              <Shortcut keys={['Esc']}>Detayı kapat</Shortcut>
              <Shortcut keys={['/']}>Aramaya git</Shortcut>
            </ul>
          </Popover>
        )}
      </div>
      <div className="relative mt-1">
        <button
          type="button"
          onClick={() => toggle('user')}
          aria-label={user ? `${user.displayName} · hesap` : 'Belediye personeli'}
          title={user ? user.displayName : 'Belediye personeli (test verisi)'}
          className={`grid h-9 w-9 place-items-center rounded-full text-[13px] font-semibold ${
            popover === 'user' ? 'bg-primary text-white' : 'bg-hover text-ink-2 hover:text-ink'
          }`}
        >
          {user ? initials(user.displayName) : <UserRound size={18} />}
        </button>
        {popover === 'user' && (
          <Popover title={user ? user.displayName : 'Test verisi'} bottom>
            {user ? (
              <div className="flex flex-col gap-3 text-[13px]">
                <div className="rounded-xl bg-subtle px-3 py-2">
                  <div className="truncate font-medium">{user.email}</div>
                  <div className="text-[12px] text-ink-3">{ROLE_LABELS[user.role]}</div>
                </div>
                <button type="button" onClick={onLogout} className={secondaryButton}>
                  <LogOut size={15} /> Çıkış yap
                </button>
              </div>
            ) : (
              <p className="m-0 text-[12.5px] text-ink-2">Backend kapalı; giriş gerekmiyor. Backend açılınca personel girişi istenir.</p>
            )}
          </Popover>
        )}
      </div>
    </nav>
  );
}

const ROLE_LABELS: Record<User['role'], string> = { citizen: 'Vatandaş', staff: 'Belediye personeli', admin: 'Yönetici' };

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toLocaleUpperCase('tr-TR'))
    .join('');
}

function RailButton({ label, active, onClick, badge, dot, children }: {
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: number;
  dot?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`relative grid h-10 w-10 place-items-center rounded-xl transition-colors ${
        active ? 'bg-primary text-white' : 'text-ink-2 hover:bg-hover hover:text-ink'
      }`}
    >
      {children}
      {badge != null && (
        <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-orange px-1 text-[10px] font-bold text-white ring-2 ring-surface">
          {badge}
        </span>
      )}
      {dot && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-surface" style={{ background: dot }} />}
    </button>
  );
}

function Popover({ title, bottom, children }: { title: string; bottom?: boolean; children: ReactNode }) {
  return (
    <div role="dialog" aria-label={title} className={`${card} pop-in absolute left-[calc(100%+14px)] w-[340px] p-4 ${bottom ? 'bottom-0' : 'top-0'}`}>
      <div className="mb-3 text-[14px] font-semibold">{title}</div>
      {children}
    </div>
  );
}

function Shortcut({ keys, children }: { keys: string[]; children: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="text-ink-2">{children}</span>
      <span className="flex gap-1">{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</span>
    </li>
  );
}

function SystemStatus({ stats, connection, error, lastUpdated }: {
  stats: Stats | null;
  connection: Connection | null;
  error: string | null;
  lastUpdated: number | null;
}) {
  const mode = connection?.mode ?? null;
  const p = stats?.pipeline;
  const label = !mode
    ? 'Bağlanıyor…'
    : mode === 'api'
      ? `Canlı API · ${connection?.health?.pipelineMode === 'fal' ? 'fal hattı' : 'mock hat'}`
      : 'Test verisi · backend kapalı';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-xl bg-subtle px-3 py-2">
        <span className="font-medium">{label}</span>
        <span className="text-[11px] text-ink-3">{lastUpdated ? formatAgo(new Date(lastUpdated).toISOString()) : ''}</span>
      </div>
      <dl className="m-0 grid grid-cols-2 gap-2">
        <Metric label="Ort. işlem süresi" value={p ? formatMs(p.avgMs) : '—'} sub="fotoğraf → karar" />
        <Metric label="p95 süre" value={p ? formatMs(p.p95Ms) : '—'} sub="en yavaş %5" />
        <Metric label="İhbar başı maliyet" value={p ? formatUsd(p.avgCostUsd) : '—'} sub="fal çağrıları" />
        <Metric label="Toplam maliyet" value={p ? formatUsd(p.totalCostUsd) : '—'} sub={stats ? `${formatNumber(stats.reports.total)} ihbar` : ''} />
        <Metric label="Ret oranı" value={stats ? percent(stats.reports.rejected / Math.max(1, stats.reports.total)) : '—'} sub="doğrulamadan geçemeyen" />
        <Metric label="Birleştirilen" value={stats ? formatNumber(stats.reports.merged) : '—'} sub="kopya ihbar" />
      </dl>
      {connection?.health && Object.keys(connection.health.models).length > 0 && (
        <div>
          <SectionLabel>Modeller</SectionLabel>
          <ul className="m-0 mt-1 list-none p-0 text-[12px]">
            {Object.entries(connection.health.models).map(([k, v]) => (
              <li key={k} className="flex justify-between gap-2">
                <span className="text-ink-2">{k}</span>
                <span className="truncate font-mono text-[11px]">{v}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p className="m-0 rounded-xl bg-[#fdeced] px-3 py-2 text-[12px] text-[#c4343a]">{error}</p>}
      {mode === 'fixtures' && (
        <p className="m-0 text-[12px] text-ink-3">
          {API_URL} adresinde backend bulunamadı. Panel yerleşik test verisini gösteriyor; backend açılınca otomatik geçer.
        </p>
      )}
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-line px-3 py-2">
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className="m-0 text-[17px] font-semibold tabular">{value}</dd>
      <dd className="m-0 truncate text-[11px] text-ink-3">{sub || ' '}</dd>
    </div>
  );
}
