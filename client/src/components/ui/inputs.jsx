import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFieldProps } from './fieldContext';

const fieldBase =
  'w-full rounded border bg-surface px-3 text-base text-fg placeholder:text-fg-muted/70 sm:text-sm ' +
  'focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-focus ' +
  'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70 ' +
  'aria-[invalid=true]:border-danger aria-[invalid=true]:border-2';

export const Input = forwardRef(function Input({ className, invalid, id, ...props }, ref) {
  const field = useFieldProps({ id, invalid, describedBy: props['aria-describedby'] });
  return (
    <input
      ref={ref}
      className={cn(fieldBase, 'min-h-touch border-border', className)}
      {...props}
      {...field}
    />
  );
});

export const Textarea = forwardRef(function Textarea(
  { className, invalid, id, rows = 4, ...props },
  ref,
) {
  const field = useFieldProps({ id, invalid, describedBy: props['aria-describedby'] });
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(fieldBase, 'border-border py-2', className)}
      {...props}
      {...field}
    />
  );
});

// options: [{value, label}] or children <option>
export const Select = forwardRef(function Select(
  { className, invalid, id, options, placeholder, children, ...props },
  ref,
) {
  const field = useFieldProps({ id, invalid, describedBy: props['aria-describedby'] });
  return (
    <div className="relative">
      <select
        ref={ref}
        className={cn(fieldBase, 'min-h-touch appearance-none border-border pr-9', className)}
        {...props}
        {...field}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options
          ? options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))
          : children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
      />
    </div>
  );
});

export const Checkbox = forwardRef(function Checkbox({ label, className, id, ...props }, ref) {
  const autoId = useId();
  const cid = id || `c${autoId.replace(/:/g, '')}`;
  return (
    <label
      htmlFor={cid}
      className={cn('inline-flex min-h-touch cursor-pointer items-center gap-2 text-sm', className)}
    >
      <input
        ref={ref}
        id={cid}
        type="checkbox"
        className="h-5 w-5 rounded border-border accent-[rgb(var(--accent))]"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
});

// Works uncontrolled with react-hook-form (pass register(name) as `inputProps`) or controlled.
export function RadioGroup({
  legend,
  name,
  options,
  value,
  onChange,
  inputProps,
  error,
  className,
  orientation = 'vertical',
}) {
  const autoId = useId();
  const errId = `rg${autoId.replace(/:/g, '')}-err`;
  return (
    <fieldset className={cn('flex flex-col gap-1.5', className)} aria-describedby={error ? errId : undefined}>
      {legend && <legend className="mb-1 text-sm font-medium">{legend}</legend>}
      <div className={cn('flex gap-2', orientation === 'vertical' ? 'flex-col' : 'flex-wrap')}>
        {options.map((o) => (
          <label
            key={o.value}
            className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded border border-border px-3 text-sm has-[:checked]:border-accent has-[:checked]:bg-accent-soft"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              className="h-4 w-4 accent-[rgb(var(--accent))]"
              {...(inputProps
                ? inputProps
                : { checked: value === o.value, onChange: () => onChange?.(o.value) })}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errId} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
