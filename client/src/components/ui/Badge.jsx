import { cn } from '@/lib/utils';

// Full class strings (not concatenated) so Tailwind can see them.
const styles = {
  solid: {
    success: 'bg-accent text-accent-fg border-accent',
    neutral: 'bg-fg text-bg border-fg',
    danger: 'bg-danger text-danger-fg border-danger',
    info: 'bg-info text-surface border-info',
    warning: 'bg-warning text-surface border-warning',
  },
  soft: {
    success: 'bg-accent-soft text-fg border-accent/40',
    neutral: 'bg-muted text-fg border-border',
    danger: 'bg-danger-soft text-fg border-danger/40',
    info: 'bg-info-soft text-fg border-info/40',
    warning: 'bg-warning-soft text-fg border-warning/40',
  },
  outline: {
    success: 'bg-transparent text-fg border-accent border-2',
    neutral: 'bg-transparent text-fg border-fg border-2',
    danger: 'bg-transparent text-fg border-danger border-2',
    info: 'bg-transparent text-fg border-info border-2',
    warning: 'bg-transparent text-fg border-warning border-2',
  },
  dashed: {
    success: 'bg-transparent text-fg border-accent border-2 border-dashed',
    neutral: 'bg-transparent text-fg-muted border-fg-muted border-2 border-dashed',
    danger: 'bg-transparent text-fg border-danger border-2 border-dashed',
    info: 'bg-transparent text-fg border-info border-2 border-dashed',
    warning: 'bg-transparent text-fg border-warning border-2 border-dashed',
  },
  dotted: {
    success: 'bg-transparent text-fg border-accent border-2 border-dotted',
    neutral: 'bg-transparent text-fg-muted border-fg-muted border-2 border-dotted',
    danger: 'bg-transparent text-fg border-danger border-2 border-dotted',
    info: 'bg-transparent text-fg border-info border-2 border-dotted',
    warning: 'bg-transparent text-fg border-warning border-2 border-dotted',
  },
};

export function Badge({ variant = 'soft', tone = 'neutral', icon: Icon, children, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
        styles[variant]?.[tone] || styles.soft.neutral,
        className,
      )}
    >
      {Icon && <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
      {children}
    </span>
  );
}
