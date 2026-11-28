import type { Stats } from '../types/contract';
import { formatMs, formatUsd, percent } from '../lib/format';

interface Tile {
  label: string;
  value: string | number;
  sub: string;
  tone?: 'alert';
}

export function StatsStrip({ stats, criticalUnassigned }: { stats: Stats | null; criticalUnassigned: number }) {
  const s = stats;
  const tiles: Tile[] = s
    ? [
        { label: 'Open', value: s.issues.open, sub: `${criticalUnassigned} severity 4–5 not started`, tone: criticalUnassigned > 0 ? 'alert' : undefined },
        { label: 'In progress', value: s.issues.in_progress, sub: `${s.issues.dismissed} dismissed` },
        { label: 'Resolved', value: s.issues.resolved, sub: `of ${totalIssues(s)} issues` },
        {
          label: 'Citizen reports',
          value: s.reports.total,
          sub: `${s.reports.merged} merged · ${s.reports.rejected} rejected (${percent(s.reports.rejected / Math.max(1, s.reports.total))})`,
        },
        { label: 'Pipeline latency', value: formatMs(s.pipeline.avgMs), sub: `p95 ${formatMs(s.pipeline.p95Ms)} · photo → verdict` },
        { label: 'Cost per report', value: formatUsd(s.pipeline.avgCostUsd), sub: `${formatUsd(s.pipeline.totalCostUsd)} total on fal` },
      ]
    : [];

  return (
    <section className="grid grid-cols-6 gap-px border-b border-line bg-line">
      {(tiles.length ? tiles : Array.from({ length: 6 }, () => null)).map((t, i) => (
        <div key={t?.label ?? i} className="bg-panel px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-3">{t?.label ?? ' '}</div>
          <div className={`mt-0.5 text-[22px] font-semibold tabular ${t?.tone === 'alert' ? 'text-bad' : ''}`}>{t?.value ?? '—'}</div>
          <div className="truncate text-xs text-ink-2">{t?.sub ?? ' '}</div>
        </div>
      ))}
    </section>
  );
}

function totalIssues(s: Stats) {
  return s.issues.open + s.issues.in_progress + s.issues.resolved + s.issues.dismissed;
}
