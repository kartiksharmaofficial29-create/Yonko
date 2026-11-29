import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function FilterBar({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-end gap-3 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5',
        className
      )}
    >
      {children}
    </div>
  );
}
