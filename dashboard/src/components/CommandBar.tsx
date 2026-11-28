import { useEffect, useRef, useState } from 'react';
import type { Connection } from '../api/client';
import { API_URL } from '../api/client';
import type { Stats } from '../types/contract';
import { formatAgo, formatMs, formatNumber, formatUsd, percent } from '../lib/format';
import { SectionLabel } from './badges';

interface Kpi {
  label: string;
  value: number | null;
  sub: string;
  alert?: boolean;
}

/** Header + operational KPIs in one dense bar. System metrics live in the status popover. */
export function CommandBar({ stats, connection, error, lastUpdated, criticalNotStarted }: {
  stats: Stats | null;
  connection: Connection | null;
  error: string | null;
  lastUpdated: number | null;
  criticalNotStarted: number;
}) {
  const s = stats;
  const kpis: Kpi[] = [
    { label: 'Açık', value: s?.issues.open ?? null, sub: `${criticalNotStarted} kritik, başlanmadı`, alert: criticalNotStarted > 0 },
    { label: 'Çalışılıyor', value: s?.issues.in_progress ?? null, sub: `${s?.issues.dismissed ?? 0} geçersiz sayıldı` },
    { label: 'Çözüldü', value: s?.issues.resolved ?? null, sub: s ? `toplam ${formatNumber(totalIssues(s))} sorundan` : '' },
    {
      label: 'Vatandaş ihbarı',
      value: s?.reports.total ?? null,
      sub: s ? `${s.reports.merged} birleştirildi · ${s.reports.rejected} reddedildi` : '',
    },
  ];

  return (
    <header className="flex h-16 shrink-0 items-stretch border-b border-frame bg-panel">
      <div className="flex w-[236px] shrink-0 items-center gap-2.5 border-r border-frame px-4">
        <span className="grid h-7 w-7 place-items-center bg-accent font-mono text-[13px] font-bold text-white">CL</span>
        <div className="leading-tight">
          <div className="font-mono text-[13px] font-bold uppercase tracking-wider">CivicLens</div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-ink-3">Belediye konsolu</div>
        </div>
      </div>

      {kpis.map((k) => (
        <div key={k.label} className="flex min-w-[150px] flex-col justify-center border-r border-line px-4">
          <SectionLabel>{k.label}</SectionLabel>
          <div className="flex items-baseline gap-2">
            <span className={`font-mono text-[22px] font-bold leading-tight tabular ${k.alert ? 'text-danger' : ''}`}>
              {k.value == null ? '—' : formatNumber(k.value)}
            </span>
          </div>
          <span className={`truncate font-mono text-[10.5px] tabular ${k.alert ? 'text-danger' : 'text-ink-3'}`}>{k.sub || ' '}</span>
        </div>
      ))}

      <div className="flex-1" />

      <SystemStatus stats={stats} connection={connection} error={error} lastUpdated={lastUpdated} />
    </header>
  );
}

function SystemStatus({ stats, connection, error, lastUpdated }: {
  stats: Stats | null;
  connection: Connection | null;
  error: string | null;
  lastUpdated: number | null;
}) {
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc, true);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);

  const mode = connection?.mode ?? null;
  const dot = error ? 'bg-danger' : mode === 'api' ? 'bg-[#2f8f4e]' : 'bg-amber';
  const label = !mode
    ? 'Bağlanıyor…'
    : mode === 'api'
      ? `Canlı API · ${connection?.health?.pipelineMode === 'fal' ? 'fal hattı' : 'mock hat'}`
      : 'Test verisi · backend kapalı';
  const p = stats?.pipeline;

  return (
    <div ref={root} className="relative flex items-stretch border-l border-frame">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-2.5 px-4 text-left hover:bg-hover ${open ? 'bg-hover' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <span className={`h-2 w-2 ${dot}`} />
        <span className="leading-tight">
          <span className="block font-mono text-[11px] font-semibold uppercase tracking-wide">{label}</span>
          <span className="block font-mono text-[10px] text-ink-3 tabular">
            {lastUpdated ? `güncellendi ${formatAgo(new Date(lastUpdated).toISOString())}` : ' '}
            {p ? ` · ${formatMs(p.avgMs)} · ${formatUsd(p.avgCostUsd)}/ihbar` : ''}
          </span>
        </span>
        <span className="font-mono text-[10px] text-ink-3">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div role="dialog" aria-label="Sistem durumu" className="absolute right-0 top-full z-[1000] w-[340px] border border-frame bg-panel">
          <div className="border-b border-line px-3 py-2">
            <SectionLabel>Sistem durumu</SectionLabel>
          </div>
          <dl className="m-0 grid grid-cols-2 gap-px bg-line">
            <Metric label="Ort. işlem süresi" value={p ? formatMs(p.avgMs) : '—'} sub="fotoğraf → karar" />
            <Metric label="p95 süre" value={p ? formatMs(p.p95Ms) : '—'} sub="en yavaş %5" />
            <Metric label="İhbar başı maliyet" value={p ? formatUsd(p.avgCostUsd) : '—'} sub="fal çağrıları" />
            <Metric label="Toplam maliyet" value={p ? formatUsd(p.totalCostUsd) : '—'} sub={stats ? `${formatNumber(stats.reports.total)} ihbar` : ''} />
            <Metric
              label="Ret oranı"
              value={stats ? percent(stats.reports.rejected / Math.max(1, stats.reports.total)) : '—'}
              sub="doğrulamadan geçemeyen"
            />
            <Metric label="Veri kaynağı" value={mode === 'api' ? 'API' : mode === 'fixtures' ? 'Test' : '—'} sub={API_URL.replace(/^https?:\/\//, '')} />
          </dl>
          {connection?.health && Object.keys(connection.health.models).length > 0 && (
            <div className="border-t border-line px-3 py-2">
              <SectionLabel>Modeller</SectionLabel>
              <ul className="m-0 mt-1 list-none p-0 font-mono text-[11px]">
                {Object.entries(connection.health.models).map(([k, v]) => (
                  <li key={k} className="flex justify-between gap-2">
                    <span className="text-ink-2">{k}</span>
                    <span className="truncate">{v}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {error && <div className="border-t border-line px-3 py-2 font-mono text-[11px] text-danger">{error}</div>}
          {mode === 'fixtures' && (
            <div className="border-t border-line px-3 py-2 text-[11.5px] text-ink-2">
              {API_URL} adresinde backend bulunamadı. Panel yerleşik test verisini gösteriyor; backend açılınca otomatik geçer.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-panel px-3 py-2">
      <dt className="font-mono text-[10px] uppercase tracking-widest text-ink-3">{label}</dt>
      <dd className="m-0 font-mono text-[17px] font-bold tabular">{value}</dd>
      <dd className="m-0 truncate font-mono text-[10px] text-ink-3">{sub || ' '}</dd>
    </div>
  );
}

function totalIssues(s: Stats) {
  return s.issues.open + s.issues.in_progress + s.issues.resolved + s.issues.dismissed;
}
