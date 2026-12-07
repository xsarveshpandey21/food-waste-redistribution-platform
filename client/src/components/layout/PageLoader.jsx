import { Loader2 } from 'lucide-react';

export function PageLoader({ label = 'Loading page' }) {
  return (
    <div role="status" className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-fg-muted">
      <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin text-accent" />
      <span className="text-sm">{label}…</span>
    </div>
  );
}
