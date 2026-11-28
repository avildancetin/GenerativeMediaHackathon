import { useState } from 'react';
import type { CategoryId, IssueStatus, Severity } from '../types/contract';
import { SEVERITY_COLORS, SEVERITY_LABELS, STATUS_LABELS } from '../lib/labels';
import { placeholderPhoto } from '../lib/placeholder';

/** Colour + number + label: severity is never conveyed by colour alone. */
export function SeverityBadge({ severity, showLabel = true }: { severity: Severity; showLabel?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className="inline-grid h-5 w-5 place-items-center rounded text-[11px] font-bold tabular"
        style={{ background: SEVERITY_COLORS[severity], color: severity === 3 ? '#1f1a05' : '#fff' }}
        aria-label={`Severity ${severity} of 5`}
      >
        {severity}
      </span>
      {showLabel && <span className="text-xs text-ink-2">{SEVERITY_LABELS[severity]}</span>}
    </span>
  );
}

const STATUS_STYLES: Record<IssueStatus, string> = {
  open: 'border-line-strong text-ink-2 bg-panel',
  in_progress: 'border-accent/40 text-accent bg-accent-soft',
  resolved: 'border-ok/30 text-ok bg-[#eaf5ef]',
  dismissed: 'border-line text-ink-3 bg-panel-2 line-through',
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-px text-[11.5px] font-medium ${STATUS_STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2">
      <b className="w-6 text-right tabular">{score}</b>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <i className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, score)}%` }} />
      </span>
    </div>
  );
}

export function ConfidenceMeter({ value }: { value: number }) {
  const color = value >= 0.8 ? 'var(--color-ok)' : value >= 0.6 ? 'var(--color-warn)' : 'var(--color-bad)';
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-line">
        <i className="block h-full" style={{ width: `${value * 100}%`, background: color }} />
      </span>
      <span className="tabular text-xs" style={{ color }}>
        {Math.round(value * 100)}%
      </span>
    </span>
  );
}

/** Image that falls back to a neutral placeholder when the URL is missing or broken. */
export function Photo({ src, category, seed = 0, className, alt = '' }: {
  src?: string; category: CategoryId; seed?: number; className?: string; alt?: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = !src || failed ? placeholderPhoto(category, seed) : src;
  return <img src={url} alt={alt} className={className} onError={() => setFailed(true)} loading="lazy" />;
}
