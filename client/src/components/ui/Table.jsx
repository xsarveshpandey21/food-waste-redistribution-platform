import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from './Skeleton';

/**
 * Responsive, sortable table. Below `md` it collapses into a stacked card list.
 * columns: [{ key, header, render?(row), sortable?, accessor?(row), className?, primary? }]
 *   primary: shown as the card title on mobile.
 * Sorting is controlled when `sort` + `onSortChange` are given (server-side), otherwise local.
 */
export function Table({
  columns,
  rows,
  rowKey = (r) => r._id,
  caption,
  sort: controlledSort,
  onSortChange,
  loading = false,
  skeletonRows = 5,
  empty,
}) {
  const [localSort, setLocalSort] = useState(null);
  const sort = onSortChange ? controlledSort : localSort;

  const sortedRows = useMemo(() => {
    if (onSortChange || !localSort) return rows;
    const col = columns.find((c) => c.key === localSort.key);
    const get = col?.accessor || ((r) => r[localSort.key]);
    const dir = localSort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      if (va == null) return 1;
      if (vb == null) return -1;
      return va > vb ? dir : va < vb ? -dir : 0;
    });
  }, [rows, columns, localSort, onSortChange]);

  const toggleSort = (key) => {
    const next = sort?.key === key && sort.dir === 'asc' ? { key, dir: 'desc' } : { key, dir: 'asc' };
    if (onSortChange) onSortChange(next);
    else setLocalSort(next);
  };

  const cellValue = (col, row) => (col.render ? col.render(row) : (row[col.key] ?? '—'));
  const primary = columns.find((c) => c.primary) || columns[0];

  if (!loading && rows.length === 0 && empty) return empty;

  return (
    <div>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full border-collapse text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="bg-muted text-xs uppercase tracking-wide text-fg-muted">
            <tr>
              {columns.map((col) => {
                const active = sort?.key === col.key;
                const ariaSort = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined;
                return (
                  <th key={col.key} scope="col" aria-sort={ariaSort} className={cn('px-4 py-3 font-semibold', col.className)}>
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 rounded uppercase hover:text-fg"
                      >
                        {col.header}
                        {active ? (
                          sort.dir === 'asc' ? (
                            <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
                          )
                        ) : (
                          <ArrowUpDown aria-hidden="true" className="h-3.5 w-3.5 opacity-50" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {loading
              ? Array.from({ length: skeletonRows }, (_, i) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td key={c.key} className="px-4 py-3">
                        <Skeleton className="h-4 w-full max-w-[160px]" />
                      </td>
                    ))}
                  </tr>
                ))
              : sortedRows.map((row) => (
                  <tr key={rowKey(row)} className="hover:bg-muted/60">
                    {columns.map((col) => (
                      <td key={col.key} className={cn('px-4 py-3 align-middle', col.className)}>
                        {cellValue(col, row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="space-y-3 md:hidden" aria-label={caption}>
        {loading
          ? Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="rounded-lg border border-border bg-surface p-4">
                <Skeleton className="mb-3 h-5 w-1/2" />
                <Skeleton className="mb-2 h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </li>
            ))
          : sortedRows.map((row) => (
              <li key={rowKey(row)} className="rounded-lg border border-border bg-surface p-4">
                <div className="mb-2 font-medium">{cellValue(primary, row)}</div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  {columns
                    .filter((c) => c !== primary)
                    .map((col) => (
                      <div key={col.key} className="contents">
                        <dt className="text-fg-muted">{col.header}</dt>
                        <dd className="min-w-0 break-words">{cellValue(col, row)}</dd>
                      </div>
                    ))}
                </dl>
              </li>
            ))}
      </ul>
    </div>
  );
}
