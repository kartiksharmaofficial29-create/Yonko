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
        'flex flex-col items-start justify-between gap-4 rounded-[12px] border border-[#F3C5B6] bg-white p-5 shadow-[0_2px_8px_rgba(0,0,0,0.025)] sm:flex-row sm:items-center',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#FCEAE4] text-[#D96B54]">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-[#1A1A1A]">
            {title}
          </h3>
          <p className="mt-1 text-xs text-[#737373]">{message}</p>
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
