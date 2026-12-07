import { Link } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Logo({ to = '/', className }) {
  return (
    <Link
      to={to}
      className={cn('inline-flex min-h-touch items-center gap-2 font-semibold text-fg no-underline hover:no-underline', className)}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded bg-accent text-accent-fg">
        <Leaf aria-hidden="true" className="h-5 w-5" />
      </span>
      <span className="text-lg tracking-tight">FoodShare</span>
    </Link>
  );
}
