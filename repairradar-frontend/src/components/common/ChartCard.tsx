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
      <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#F3F3F5] pb-3">
        <div>
          {code && (
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8E8E93]">
              {code}
            </span>
          )}
          <h3 className="text-[14px] font-semibold text-[#1A1A1A]">
            {title}
          </h3>
          {subtitle && <p className="mt-0.5 text-xs text-[#8E8E93]">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="min-h-[220px] flex-1">{children}</div>
    </AppCard>
  );
}
