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
        'flex flex-col items-start justify-between gap-4 rounded-[10px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_3px_rgba(17,22,19,0.04)] sm:flex-row sm:items-center',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFB] text-[#C9252B]">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="text-[14px] font-semibold tracking-tight text-[#111827]">
            {title}
          </h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#4B5563]">{message}</p>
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
