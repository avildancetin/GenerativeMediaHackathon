import { useState, type ReactNode } from 'react';
import type { CategoryId, IssueStatus, Severity } from '../types/contract';
import { priorityTone, SEVERITY_COLORS, SEVERITY_LABELS, STATUS_COLORS, STATUS_LABELS } from '../lib/labels';
import { placeholderPhoto } from '../lib/placeholder';

export function SectionLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`text-[12px] font-semibold text-ink-2 ${className}`}>{children}</span>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-md border border-line bg-surface px-1.5 font-sans text-[11px] font-medium text-ink-2 shadow-[0_1px_0_var(--color-line)]">
      {children}
    </kbd>
  );
}

export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return <i className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: color }} />;
}

/** Colour + number + label: severity is never conveyed by colour alone. */
export function SeverityBadge({ severity, showLabel = true }: { severity: Severity; showLabel?: boolean }) {
  const color = SEVERITY_COLORS[severity];
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px]"
      style={{ background: `${color}1f` }}
      aria-label={`Önem ${severity} / 5`}
    >
      <Dot color={color} size={7} />
      <b className="font-semibold tabular">{severity}</b>
      {showLabel && <span className="text-ink-2">{SEVERITY_LABELS[severity]}</span>}
    </span>
  );
}

export function StatusBadge({ status }: { status: IssueStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-2 py-0.5 text-[12px] font-medium ${
        status === 'dismissed' ? 'text-ink-3 line-through' : 'text-ink'
      }`}
    >
      <Dot color={STATUS_COLORS[status]} size={7} />
      {STATUS_LABELS[status]}
    </span>
  );
}

/** Tinted rounded badge for the 0–100 priority score. */
export function PriorityBadge({ score, size = 'md' }: { score: number; size?: 'md' | 'lg' }) {
  const t = priorityTone(score);
  const box = size === 'lg' ? 'h-11 w-11 rounded-xl text-[17px]' : 'h-8 w-9 rounded-lg text-[13px]';
  return (
    <span
      className={`inline-grid shrink-0 place-items-center font-semibold tabular ${box}`}
      style={{ background: t.bg, color: t.fg }}
      aria-label={`Öncelik ${score} / 100`}
    >
      {score}
    </span>
  );
}

export function ConfidenceMeter({ value }: { value: number }) {
  const color = value >= 0.8 ? 'var(--color-green)' : value >= 0.6 ? 'var(--color-amber)' : 'var(--color-red)';
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-hover">
        <i className="block h-full rounded-full" style={{ width: `${value * 100}%`, background: color }} />
      </span>
      <span className="text-xs font-medium tabular text-ink-2">%{Math.round(value * 100)}</span>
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
