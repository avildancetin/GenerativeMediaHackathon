import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Activity, Bell, CircleCheck, Inbox, Keyboard, LayoutList, LogOut, MapPinned, SlidersHorizontal, Undo2, UserMinus, UserRound, UsersRound, Wrench } from 'lucide-react';
import { API_URL, type Connection } from '../api/client';
import { ROLE_TR, type Stats } from '../types/contract';
import { initials, type Session } from '../auth/session';
import type { Notification, NotificationKind } from '../types/proposed';
import { DEPARTMENT_LABELS, RETURN_REASON_LABELS } from '../lib/departments';
import { formatAgo, formatDateTime, formatMs, formatNumber, formatUsd, percent } from '../lib/format';
import { card, secondaryButton } from '../lib/ui';
import { Kbd, SectionLabel } from './badges';

type PopoverId = 'notifications' | 'system' | 'keys' | 'profile';

/** Slim icon rail on the left: panel toggles on top, system status, help and profile below. */
export function SideRail({ listOpen, filtersOpen, activeFilters, onToggleList, onToggleFilters, stats, connection, error, lastUpdated, session, onSignOut, notifications, onMarkRead, onOpenIssue, live, onOpenAccounts }: {
  listOpen: boolean;
  filtersOpen: boolean;
  activeFilters: number;
  onToggleList: () => void;
  onToggleFilters: () => void;
  stats: Stats | null;
  connection: Connection | null;
  error: string | null;
  lastUpdated: number | null;
  session: Session;
  onSignOut: () => void;
  notifications: Notification[];
  onMarkRead: (ids?: string[]) => void;
  onOpenIssue: (id: string) => void;
  /** Connected to GET /api/events. */
  live: boolean;
  /** Admin only: opens account management. */
  onOpenAccounts?: () => void;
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
  const admin = session.role.kind === 'admin';
  const unread = notifications.filter((n) => !n.read).length;
  const mode = connection?.mode ?? null;
  const statusDot = error ? 'var(--color-red)' : mode === 'api' && live ? 'var(--color-green)' : 'var(--color-amber)';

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
        <RailButton label="Bildirimler" active={popover === 'notifications'} onClick={() => toggle('notifications')} badge={unread || undefined}>
          <Bell size={19} />
        </RailButton>
        {popover === 'notifications' && (
          <NotificationsPanel
            notifications={notifications}
            admin={admin}
            onMarkAll={() => onMarkRead()}
            onPick={(n) => {
              if (!n.read) onMarkRead([n.id]);
              if (n.kind !== 'unassigned') {
                onOpenIssue(n.issueId);
                setPopover(null);
              }
            }}
          />
        )}
      </div>

      {onOpenAccounts && (
        <RailButton label="Hesap yönetimi" active={false} onClick={onOpenAccounts}>
          <UsersRound size={19} />
        </RailButton>
      )}

      {admin && (
        <div className="relative">
          <RailButton label="Sistem durumu" active={popover === 'system'} onClick={() => toggle('system')} dot={statusDot}>
            <Activity size={19} />
          </RailButton>
          {popover === 'system' && (
            <Popover title="Sistem durumu">
              <SystemStatus stats={stats} connection={connection} error={error} lastUpdated={lastUpdated} live={live} />
            </Popover>
          )}
        </div>
      )}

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
          onClick={() => toggle('profile')}
          aria-label="Profil"
          aria-pressed={popover === 'profile'}
          title={session.name}
          className={`grid h-9 w-9 place-items-center rounded-full text-[12px] font-semibold transition-colors ${
            popover === 'profile' ? 'bg-primary text-white' : 'bg-hover text-ink-2 hover:text-ink'
          }`}
        >
          {initials(session.name) || <UserRound size={18} />}
        </button>
        {popover === 'profile' && (
          <Popover title="Profil" bottom>
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-hover text-[13px] font-semibold">{initials(session.name)}</span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{session.name}</span>
                <span className="block truncate text-[12px] text-ink-3">{session.email}</span>
                <span className="mt-1 inline-block rounded-full bg-hover px-2 py-px text-[11px] font-medium text-ink-2">
                  {admin ? ROLE_TR[session.userRole] : 'Birim hesabı'}{session.token ? '' : ' · çevrimdışı demo'}
                </span>
              </span>
            </div>
            <p className="m-0 mt-3 text-[11.5px] text-ink-3">Oturum açıldı: {formatDateTime(session.signedInAt)}</p>
            <button type="button" onClick={onSignOut} className={`${secondaryButton} mt-3 w-full`}>
              <LogOut size={15} /> Çıkış yap
            </button>
          </Popover>
        )}
      </div>
    </nav>
  );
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

function SystemStatus({ stats, connection, error, lastUpdated, live }: {
  stats: Stats | null;
  connection: Connection | null;
  error: string | null;
  lastUpdated: number | null;
  live: boolean;
}) {
  const mode = connection?.mode ?? null;
  const p = stats?.pipeline;
  const label = !mode
    ? 'Bağlanıyor…'
    : mode === 'api'
      ? `${live ? 'Canlı bağlantı' : 'API · canlı akış bekleniyor'} · ${connection?.health?.pipelineMode === 'fal' ? 'fal hattı' : 'mock hat'}`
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

const KIND_ICON: Record<NotificationKind, typeof Bell> = {
  assigned: Inbox,
  unassigned: UserMinus,
  resolved: CircleCheck,
  other_department: Undo2,
  cannot_repair: Wrench,
};
const KIND_TONE: Record<NotificationKind, string> = {
  assigned: 'bg-[#eef3ff] text-blue',
  unassigned: 'bg-hover text-ink-2',
  resolved: 'bg-[#e9f7ef] text-green',
  other_department: 'bg-[#fff4e5] text-[#a65d0a]',
  cannot_repair: 'bg-[#fdeced] text-[#c4343a]',
};

function notificationText(n: Notification, admin: boolean): string {
  const dept = DEPARTMENT_LABELS[n.department];
  switch (n.kind) {
    case 'assigned':
      return admin ? `${dept} birimine atandı` : 'Biriminize yeni iş atandı';
    case 'unassigned':
      return 'Koordinatör bu işi biriminizden aldı';
    case 'resolved':
      return `${dept} çözüldü olarak işaretledi`;
    case 'other_department':
    case 'cannot_repair':
      return `${dept} geri gönderdi · ${RETURN_REASON_LABELS[n.kind]}`;
  }
}

/** Assignments for departments; resolutions and send-backs for the coordinator. */
function NotificationsPanel({ notifications, admin, onMarkAll, onPick }: {
  notifications: Notification[];
  admin: boolean;
  onMarkAll: () => void;
  onPick: (n: Notification) => void;
}) {
  const unread = notifications.some((n) => !n.read);
  return (
    <div role="dialog" aria-label="Bildirimler" className={`${card} pop-in absolute left-[calc(100%+14px)] top-0 flex max-h-[min(640px,80vh)] w-[380px] flex-col overflow-hidden`}>
      <div className="flex items-center justify-between px-4 pb-2 pt-3">
        <span className="text-[14px] font-semibold">Bildirimler</span>
        {unread && (
          <button type="button" onClick={onMarkAll} className="text-[12px] font-medium text-ink-2 hover:text-ink">
            Tümünü okundu işaretle
          </button>
        )}
      </div>
      <p className="m-0 px-4 pb-2 text-[11.5px] text-ink-3">
        {admin ? 'Birimlerden gelen geri gönderimler ve tamamlanan işler.' : 'Koordinatörün biriminize yönlendirdiği işler.'}
      </p>
      {notifications.length === 0 ? (
        <p className="m-0 px-4 pb-6 pt-4 text-center text-[13px] text-ink-3">Henüz bildirim yok.</p>
      ) : (
        <ul className="soft-scroll m-0 min-h-0 flex-1 list-none overflow-y-auto px-2 pb-2">
          {notifications.map((n) => {
            const Icon = KIND_ICON[n.kind];
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => onPick(n)}
                  className={`flex w-full items-start gap-3 rounded-xl p-2 text-left hover:bg-hover ${n.read ? '' : 'bg-subtle'}`}
                >
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${KIND_TONE[n.kind]}`}>
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[13px] ${n.read ? 'text-ink-2' : 'font-semibold'}`}>{notificationText(n, admin)}</span>
                    <span className="block truncate text-[12px] text-ink-3">{n.issueTitle} · {n.issueId}</span>
                    {n.note && <span className="mt-0.5 block text-[12px] text-ink-2">“{n.note}”</span>}
                    <span className="block text-[11px] text-ink-3">{formatAgo(n.createdAt)}</span>
                  </span>
                  {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue" aria-label="Okunmadı" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
