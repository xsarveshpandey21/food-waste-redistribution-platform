import { cn, initials } from '@/lib/utils';

const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-base' };

export function Avatar({ name, src, size = 'md', className }) {
  return src ? (
    <img src={src} alt="" loading="lazy" className={cn('rounded-full object-cover', sizes[size], className)} />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-fg',
        sizes[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
