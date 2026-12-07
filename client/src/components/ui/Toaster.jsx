import { Toaster as HotToaster } from 'react-hot-toast';

// Themed toast container. react-hot-toast renders each toast with role="status" aria-live="polite".
export function Toaster() {
  return (
    <HotToaster
      position="top-right"
      gutter={8}
      toastOptions={{
        duration: 4000,
        className: '!bg-surface !text-fg !border !border-border !shadow-lg !text-sm !max-w-sm',
        success: { iconTheme: { primary: 'rgb(var(--accent))', secondary: 'rgb(var(--accent-fg))' } },
        error: { duration: 6000, iconTheme: { primary: 'rgb(var(--danger))', secondary: 'rgb(var(--danger-fg))' } },
      }}
    />
  );
}
