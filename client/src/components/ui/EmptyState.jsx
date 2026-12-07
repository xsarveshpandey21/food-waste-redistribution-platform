import { AlertTriangle, Inbox, RotateCw } from 'lucide-react';
import { cn, getErrorMessage } from '@/lib/utils';
import { Button } from './Button';

export function EmptyState({ icon: Icon = Inbox, title, description, action, className, children }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-3 rounded-full bg-muted p-3">
        <Icon aria-hidden="true" className="h-6 w-6 text-fg-muted" />
      </div>
      <h3 className="text-base">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-fg-muted">{description}</p>}
      {children}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// Shown when a query fails; offers a retry
export function ErrorState({ error, onRetry, title = 'Could not load this', className }) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-danger/40 bg-danger-soft/40 px-6 py-10 text-center',
        className,
      )}
    >
      <AlertTriangle aria-hidden="true" className="mb-2 h-6 w-6 text-danger" />
      <h3 className="text-base">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-fg-muted">{getErrorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={() => onRetry()}>
          <RotateCw aria-hidden="true" className="h-4 w-4" />
          Try again
        </Button>
      )}
    </div>
  );
}
