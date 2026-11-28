import { useState, type ReactNode } from 'react';
import type { CategoryId, IssueStatus, Severity } from '../types/contract';
import { priorityColor, SEVERITY_COLORS, SEVERITY_LABELS, STATUS_LABELS } from '../lib/labels';
import { placeholderPhoto } from '../lib/placeholder';

/** 10px uppercase mono header used for every section label. */
export function SectionLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`font-mono text-[10px] font-medium uppercase tracking-widest text-ink-2 ${className}`}>{children}</span>;
}

/** Tactile keycap. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="mr-1 inline-block border border-b-2 border-frame bg-panel px-1.5 py-0.5 font-mono text-[10px] leading-none text-ink">
      {children}
    </kbd>
  );
}

/** Colour + number + label: severity is never conveyed by colour alone. */
export function SeverityBadge({ severity, showLabel = true }: { severity: Severity; showLabel?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className="inline-grid h-[18px] w-[18px] place-items-center font-mono text-[11px] font-bold text-white tabular"
        style={{ background: SEVERITY_COLORS[severity] }}
        aria-label={`Önem ${severity} / 5`}
      >
        {severity}
      </span>
      {showLabel && <span className="text-xs text-ink-2">{SEVERITY_LABELS[severity]}</span>}
    </span>
  );
}

const STATUS_STYLES: Record<IssueStatus, string> = {
  open: 'border-frame text-ink bg-panel',
  in_progress: 'border-accent text-white bg-accent',
  resolved: 'border-ink text-panel bg-ink',
  dismissed: 'border-line text-ink-3 bg-transparent line-through',
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap border px-1.5 py-px font-mono text-[10.5px] font-medium uppercase tracking-wide ${STATUS_STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

/** Square mono badge for the 0–100 priority score, coloured by urgency. */
export function PriorityBadge({ score, size = 'md' }: { score: number; size?: 'md' | 'lg' }) {
  const c = priorityColor(score);
  const box = size === 'lg' ? 'h-9 min-w-9 text-base' : 'h-7 min-w-8 text-[13px]';
  return (
    <span
      className={`inline-grid place-items-center border px-1 font-mono font-bold tabular ${box}`}
      style={{ background: c.bg, color: c.fg, borderColor: c.border }}
      aria-label={`Öncelik ${score} / 100`}
    >
      {score}
    </span>
  );
}

export function ConfidenceMeter({ value }: { value: number }) {
  const color = value >= 0.8 ? 'var(--color-ink)' : value >= 0.6 ? 'var(--color-amber)' : 'var(--color-danger)';
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-16 border border-line bg-canvas">
        <i className="block h-full" style={{ width: `${value * 100}%`, background: color }} />
      </span>
      <span className="font-mono text-xs tabular" style={{ color }}>
        %{Math.round(value * 100)}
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
