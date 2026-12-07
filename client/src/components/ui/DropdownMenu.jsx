import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Menu button pattern. `trigger` is rendered inside a <button>; `items` are
 * [{ label, onSelect, icon?, danger? }] or { separator: true }. `children` can replace items
 * for custom panel content (e.g. the notifications dropdown).
 */
export function DropdownMenu({ trigger, triggerLabel, items, children, align = 'right', panelClassName }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const itemRefs = useRef([]);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    if (items) itemRefs.current.find(Boolean)?.focus();
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, items]);

  const actionable = items?.filter((i) => !i.separator) || [];

  const onMenuKeyDown = (e) => {
    const els = itemRefs.current.filter(Boolean);
    const idx = els.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      els[(idx + 1) % els.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      els[(idx - 1 + els.length) % els.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      els[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      els[els.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  itemRefs.current = [];
  let actionIndex = -1;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup={items ? 'menu' : 'dialog'}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={triggerLabel}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded px-2 hover:bg-muted"
      >
        {trigger}
      </button>
      {open && (
        <div
          id={menuId}
          role={items ? 'menu' : undefined}
          aria-label={items ? triggerLabel : undefined}
          onKeyDown={items ? onMenuKeyDown : undefined}
          className={cn(
            'absolute z-40 mt-2 min-w-[12rem] overflow-hidden rounded-lg border border-border bg-surface py-1 shadow-lg',
            align === 'right' ? 'right-0' : 'left-0',
            panelClassName,
          )}
        >
          {items
            ? items.map((item, i) => {
                if (item.separator) return <div key={`sep-${i}`} role="separator" className="my-1 h-px bg-border" />;
                actionIndex += 1;
                const ai = actionIndex;
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    ref={(el) => (itemRefs.current[ai] = el)}
                    role="menuitem"
                    type="button"
                    tabIndex={-1}
                    onClick={() => {
                      setOpen(false);
                      item.onSelect?.();
                    }}
                    className={cn(
                      'flex min-h-touch w-full items-center gap-2 px-4 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none',
                      item.danger && 'text-danger',
                    )}
                  >
                    {Icon && <Icon aria-hidden="true" className="h-4 w-4" />}
                    {item.label}
                  </button>
                );
              })
            : typeof children === 'function'
              ? children({ close: () => setOpen(false) })
              : children}
          {items && actionable.length === 0 && <p className="px-4 py-2 text-sm text-fg-muted">No actions</p>}
        </div>
      )}
    </div>
  );
}
