import { cn } from '@/lib/utils';

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded bg-muted', className)} />;
}

// A labelled loading region made of skeleton lines (announced once to screen readers)
export function SkeletonBlock({ lines = 3, className, label = 'Loading content' }) {
  return (
    <div role="status" aria-label={label} className={cn('space-y-3', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-4', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}

export function SkeletonCard({ className }) {
  return (
    <div role="status" aria-label="Loading" className={cn('rounded-lg border border-border bg-surface p-4', className)}>
      <Skeleton className="mb-4 h-5 w-1/2" />
      <Skeleton className="mb-2 h-4 w-full" />
      <Skeleton className="mb-2 h-4 w-5/6" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  );
}
