import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const variants = {
  primary: 'bg-accent text-accent-fg hover:bg-accent-hover border border-transparent',
  secondary: 'bg-surface text-fg border border-border hover:bg-muted',
  ghost: 'bg-transparent text-fg border border-transparent hover:bg-muted',
  danger: 'bg-danger text-danger-fg border border-transparent hover:opacity-90',
};

const sizes = {
  sm: 'min-h-[36px] px-3 text-sm gap-1.5 [@media(pointer:coarse)]:min-h-touch',
  md: 'min-h-touch px-4 text-sm gap-2',
  lg: 'min-h-[52px] px-6 text-base gap-2',
  icon: 'min-h-touch min-w-touch p-2',
};

// `as` lets a Link (or any component) look like a button: <Button as={Link} to="/x">
export const Button = forwardRef(function Button(
  {
    as: Comp = 'button',
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled,
    className,
    children,
    type,
    ...props
  },
  ref,
) {
  const isButton = Comp === 'button';
  return (
    <Comp
      ref={ref}
      type={isButton ? type || 'button' : undefined}
      disabled={isButton ? disabled || loading : undefined}
      aria-disabled={!isButton && disabled ? true : undefined}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center rounded font-medium no-underline transition-colors hover:no-underline',
        'disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
      {children}
    </Comp>
  );
});
