import type { ReactNode } from 'react';
import { AppCard } from '@/components/ui/AppCard';
import { cn } from '@/lib/utils';

export function ChartCard({
  title,
  subtitle,
  code,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  code?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AppCard className={cn('flex flex-col', className)}>
      <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div>
          {code && (
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {code}
            </span>
          )}
          <h3 className="font-editorial text-base font-semibold text-[var(--text-primary)]">
            {title}
          </h3>
          {subtitle && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="min-h-[220px] flex-1">{children}</div>
    </AppCard>
  );
}
