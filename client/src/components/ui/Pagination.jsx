import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

function pageList(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1]);
  const list = [...set].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  const out = [];
  list.forEach((p, i) => {
    if (i && p - list[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

export function Pagination({ page, limit, total, onPageChange, className }) {
  const pages = Math.max(1, Math.ceil((total || 0) / (limit || 1)));
  if (!total || pages <= 1) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);

  return (
    <nav aria-label="Pagination" className={cn('flex flex-col items-center justify-between gap-3 sm:flex-row', className)}>
      <p className="text-sm text-fg-muted" aria-live="polite">
        Showing <span className="font-medium text-fg">{from}</span>–<span className="font-medium text-fg">{to}</span> of{' '}
        <span className="font-medium text-fg">{total}</span>
      </p>
      <ul className="flex items-center gap-1">
        <li>
          <Button variant="ghost" size="icon" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
            <ChevronLeft aria-hidden="true" className="h-5 w-5" />
          </Button>
        </li>
        {pageList(page, pages).map((p) =>
          typeof p === 'string' ? (
            <li key={p} aria-hidden="true" className="px-1 text-fg-muted">
              …
            </li>
          ) : (
            <li key={p} className="hidden sm:block">
              <Button
                variant={p === page ? 'primary' : 'ghost'}
                size="icon"
                aria-current={p === page ? 'page' : undefined}
                aria-label={`Page ${p}`}
                onClick={() => onPageChange(p)}
              >
                {p}
              </Button>
            </li>
          ),
        )}
        <li className="px-2 text-sm sm:hidden">
          {page} / {pages}
        </li>
        <li>
          <Button variant="ghost" size="icon" disabled={page >= pages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
            <ChevronRight aria-hidden="true" className="h-5 w-5" />
          </Button>
        </li>
      </ul>
    </nav>
  );
}
