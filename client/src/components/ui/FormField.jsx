import { useId } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FieldContext } from './fieldContext';

export function FormField({ label, error, hint, required, children, className, id: idProp }) {
  const autoId = useId();
  const id = idProp || `f${autoId.replace(/:/g, '')}`;
  const ctx = { id, hintId: `${id}-hint`, errorId: `${id}-error`, error, hint, required };

  return (
    <FieldContext.Provider value={ctx}>
      <div className={cn('flex flex-col gap-1.5', className)}>
        {label && (
          <label htmlFor={id} className="text-sm font-medium text-fg">
            {label}
            {required && (
              <span className="ml-0.5 text-danger" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        {children}
        {hint && !error && (
          <p id={ctx.hintId} className="text-xs text-fg-muted">
            {hint}
          </p>
        )}
        <div aria-live="polite">
          {error && (
            <p id={ctx.errorId} className="flex items-center gap-1 text-xs font-medium text-danger">
              <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              {error}
            </p>
          )}
        </div>
      </div>
    </FieldContext.Provider>
  );
}
