import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Spinner({ className, label = 'Loading' }) {
  return (
    <span role="status" className="inline-flex items-center">
      <Loader2 aria-hidden="true" className={cn('h-5 w-5 animate-spin', className)} />
      <span className="sr-only">{label}</span>
    </span>
  );
}
