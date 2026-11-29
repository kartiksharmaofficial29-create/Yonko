import { AlertCircle, RefreshCw } from 'lucide-react';
import { AppButton } from '@/components/ui/AppButton';
import { cn } from '@/lib/utils';

export function ErrorState({
  title = 'Unable to load operational data',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start justify-between gap-4 rounded-[8px] border border-[#E5E7E2] border-l-[3px] border-l-[#9E3535] bg-white p-5 sm:flex-row sm:items-center',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[#E6D6D6] bg-[#FCF9F9] text-[#9E3535]">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="font-editorial text-sm font-semibold text-[var(--text-primary)]">
            {title}
          </h3>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <AppButton type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </AppButton>
      )}
    </div>
  );
}
