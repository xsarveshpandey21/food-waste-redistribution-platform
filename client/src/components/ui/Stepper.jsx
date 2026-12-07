import { Check } from 'lucide-react';
import { cn, formatDateTime, titleCase } from '@/lib/utils';
import { StatusBadge } from './StatusBadge';

/**
 * Horizontal progress stepper, e.g. Assigned → Picked up → Delivered.
 * steps: [{ value, label }], current: value of the reached step. `failed` marks a halted flow.
 */
export function Stepper({ steps, current, failed = false, className }) {
  const currentIndex = steps.findIndex((s) => s.value === current);
  return (
    <ol className={cn('flex w-full items-start', className)} aria-label="Progress">
      {steps.map((step, i) => {
        const done = i < currentIndex || (i === currentIndex && i === steps.length - 1 && !failed);
        const active = i === currentIndex && !done;
        const state = done ? 'completed' : active ? 'current' : 'upcoming';
        return (
          <li key={step.value} className="flex flex-1 flex-col items-center text-center last:flex-none sm:last:flex-1">
            <div className="flex w-full items-center">
              <span
                className={cn(
                  'z-10 mx-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold',
                  done && 'border-accent bg-accent text-accent-fg',
                  active && 'border-accent bg-surface text-fg ring-4 ring-accent/20',
                  !done && !active && 'border-dashed border-border bg-surface text-fg-muted',
                )}
              >
                {done ? <Check aria-hidden="true" className="h-4 w-4" /> : i + 1}
              </span>
            </div>
            <span className={cn('mt-2 text-xs sm:text-sm', active || done ? 'font-medium text-fg' : 'text-fg-muted')}>
              {step.label}
              <span className="sr-only"> ({state})</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Vertical status history: [{ status, at, by?, note? }], newest last. */
export function StatusTimeline({ history = [], className }) {
  if (!history.length) return <p className="text-sm text-fg-muted">No status changes yet.</p>;
  return (
    <ol className={cn('relative space-y-5 border-l-2 border-border pl-6', className)}>
      {history.map((h, i) => (
        <li key={`${h.status}-${h.at}-${i}`} className="relative">
          <span
            aria-hidden="true"
            className={cn(
              'absolute -left-[33px] top-1 h-4 w-4 rounded-full border-2 border-surface',
              i === history.length - 1 ? 'bg-accent' : 'bg-fg-muted',
            )}
          />
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={h.status} />
            <time dateTime={new Date(h.at).toISOString()} className="text-xs text-fg-muted">
              {formatDateTime(h.at)}
            </time>
          </div>
          {(h.byName || h.byRole) && (
            <p className="mt-1 text-xs text-fg-muted">
              by {h.byName || 'user'}
              {h.byRole ? ` (${titleCase(h.byRole)})` : ''}
            </p>
          )}
          {h.note && <p className="mt-1 text-sm">{h.note}</p>}
        </li>
      ))}
    </ol>
  );
}
