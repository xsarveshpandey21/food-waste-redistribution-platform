import { cloneElement, useId, useState } from 'react';
import { cn } from '@/lib/utils';

// Shows on hover and keyboard focus; ESC hides it. The child must accept ref-less props
// (onFocus etc.) and should be focusable.
export function Tooltip({ content, children, side = 'top' }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  const child = cloneElement(children, {
    'aria-describedby': open ? id : undefined,
    onMouseEnter: (e) => {
      setOpen(true);
      children.props.onMouseEnter?.(e);
    },
    onMouseLeave: (e) => {
      setOpen(false);
      children.props.onMouseLeave?.(e);
    },
    onFocus: (e) => {
      setOpen(true);
      children.props.onFocus?.(e);
    },
    onBlur: (e) => {
      setOpen(false);
      children.props.onBlur?.(e);
    },
    onKeyDown: (e) => {
      if (e.key === 'Escape') setOpen(false);
      children.props.onKeyDown?.(e);
    },
  });

  return (
    <span className="relative inline-flex">
      {child}
      {open && (
        <span
          role="tooltip"
          id={id}
          className={cn(
            'pointer-events-none absolute left-1/2 z-40 w-max max-w-xs -translate-x-1/2 rounded bg-fg px-2 py-1 text-xs text-bg shadow',
            side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
