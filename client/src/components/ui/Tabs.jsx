import { useId, useRef } from 'react';
import { cn } from '@/lib/utils';

// Controlled tabs following the WAI-ARIA tabs pattern (arrow keys, Home/End).
// tabs: [{ value, label, count? }]. Pair with <TabPanel tabsId={id} value={value}> for the content.
export function Tabs({ id, tabs, value, onChange, label, className }) {
  const autoId = useId();
  const baseId = id || autoId;
  const refs = useRef([]);

  const onKeyDown = (e, index) => {
    let next = null;
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next === null) return;
    e.preventDefault();
    refs.current[next]?.focus();
    onChange(tabs[next].value);
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn('-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1', className)}
    >
      {tabs.map((t, i) => {
        const selected = t.value === value;
        return (
          <button
            key={t.value}
            ref={(el) => (refs.current[i] = el)}
            role="tab"
            type="button"
            id={`${baseId}-tab-${t.value}`}
            aria-selected={selected}
            aria-controls={`${baseId}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              '-mb-px inline-flex min-h-touch shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors',
              selected
                ? 'border-accent text-fg'
                : 'border-transparent text-fg-muted hover:border-border hover:text-fg',
            )}
          >
            {t.label}
            {t.count != null && (
              <span className={cn('rounded-full px-2 text-xs', selected ? 'bg-accent text-accent-fg' : 'bg-muted')}>
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ tabsId, value, children, className }) {
  return (
    <div
      role="tabpanel"
      id={`${tabsId}-panel`}
      aria-labelledby={`${tabsId}-tab-${value}`}
      tabIndex={0}
      className={cn('focus-visible:outline-none', className)}
    >
      {children}
    </div>
  );
}
