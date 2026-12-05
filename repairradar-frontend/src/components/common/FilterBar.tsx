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
        'flex flex-wrap items-end gap-3 rounded-[12px] border border-[#EEEEEE] bg-white p-4 shadow-[0_2px_8px_rgba(0,0,0,0.025)]',
        className
      )}
    >
      {children}
    </div>
  );
}
