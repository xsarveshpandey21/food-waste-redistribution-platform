import { cn } from '@/lib/utils';

export function Card({ as: Comp = 'section', className, children, ...props }) {
  return (
    <Comp className={cn('rounded-lg border border-border bg-surface shadow-sm', className)} {...props}>
      {children}
    </Comp>
  );
}

export function CardHeader({ title, description, actions, className, titleAs: H = 'h2' }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-5', className)}>
      <div className="min-w-0">
        <H className="text-lg">{title}</H>
        {description && <p className="mt-0.5 text-sm text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({ className, children }) {
  return <div className={cn('px-4 py-4 sm:px-5', className)}>{children}</div>;
}
