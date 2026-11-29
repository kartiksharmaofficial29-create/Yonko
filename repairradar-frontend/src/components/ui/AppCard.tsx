import * as React from 'react';
import { cn } from '@/lib/utils';

export interface AppCardProps extends React.HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  tone?: 'default' | 'muted' | 'dark';
}

export function AppCard({
  className,
  padded = true,
  tone = 'default',
  children,
  ...props
}: AppCardProps) {
  return (
    <div
      className={cn(
        'rounded-[8px] border transition-colors duration-150',
        tone === 'default' && 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]',
        tone === 'muted' && 'border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-primary)]',
        tone === 'dark' && 'border-[#252A26] bg-[#141715] text-[#F2F3EF]',
        padded && 'p-5',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
