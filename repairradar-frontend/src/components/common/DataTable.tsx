import * as React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TableSkeleton } from './LoadingSkeleton';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  sortKey?: string;
  className?: string;
  headerClassName?: string;
  render: (row: T) => React.ReactNode;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = React.useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(max-width: 767px)').matches;
  });

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia('(max-width: 767px)');
    setIsMobile(mql.matches);
    const handler = (ev: MediaQueryListEvent) => setIsMobile(ev.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  return isMobile;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  onRowClick,
  isLoading,
  error,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription,
  emptyAction,
  sortValue,
  onSortChange,
  mobileRender,
}: {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  sortValue?: string;
  onSortChange?: (nextOrdering: string) => void;
  mobileRender?: (row: T) => React.ReactNode;
}) {
  const isMobile = useIsMobileViewport();
  const showMobileCards = Boolean(mobileRender) && isMobile;

  if (isLoading) {
    return <TableSkeleton rows={6} cols={Math.min(columns.length, 7)} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  const handleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable || !onSortChange) return;
    const key = col.sortKey ?? col.key;
    if (sortValue === key) {
      onSortChange(`-${key}`);
    } else if (sortValue === `-${key}`) {
      onSortChange(key);
    } else {
      onSortChange(`-${key}`);
    }
  };

  return (
    <div className="min-w-0 overflow-hidden rounded-[12px] border border-[#EEEEEE] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.025)]">
      {showMobileCards && mobileRender ? (
        <div className="divide-y divide-[#F3F3F5]">
          {data.map((row) => (
            <div
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={
                onRowClick
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
              className={cn(
                'p-4 transition-colors duration-100',
                onRowClick && 'cursor-pointer hover:bg-[#FAFAFB] focus-visible:bg-[#FAFAFB]'
              )}
            >
              {mobileRender(row)}
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto px-2.5 sm:px-4 py-3">
          <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="rounded-[8px] bg-[#F7F7F8]">
              {columns.map((col) => {
                const key = col.sortKey ?? col.key;
                const isAsc = sortValue === key;
                const isDesc = sortValue === `-${key}`;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={cn(
                      'px-3 sm:px-4 py-2.5 text-[11px] font-medium text-[#8E8E93] whitespace-nowrap first:rounded-l-[8px] last:rounded-r-[8px]',
                      col.headerClassName
                    )}
                  >
                    {col.sortable && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className="inline-flex items-center gap-1.5 hover:text-[#1A1A1A]"
                      >
                        <span>{col.header}</span>
                        {isAsc ? (
                          <ArrowUp className="h-3 w-3 text-[#0071E3]" aria-hidden="true" />
                        ) : isDesc ? (
                          <ArrowDown className="h-3 w-3 text-[#0071E3]" aria-hidden="true" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-50" aria-hidden="true" />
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
          <tbody className="divide-y divide-[#F3F3F5]">
            {data.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                className={cn(
                  'transition-colors duration-100',
                  onRowClick &&
                    'cursor-pointer hover:bg-[#FAFAFB] focus-visible:bg-[#FAFAFB]'
                )}
              >
                {columns.map((col) => (
                  <td key={col.key} className={cn('px-4 py-3.5 align-middle', col.className)}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
