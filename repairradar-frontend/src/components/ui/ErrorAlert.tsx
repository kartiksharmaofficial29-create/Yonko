import { AlertCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ErrorAlert({
  title,
  message,
  hint,
  onDismiss,
  className,
}: {
  title?: string;
  message: string;
  hint?: string;
  onDismiss?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-[8px] border border-[#E5E7EB] bg-white px-3.5 py-3 text-left font-sans text-[#111827] shadow-[0_1px_2px_rgba(17,22,19,0.04)]',
        className
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9252B]" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          {title && (
            <p className="text-[13px] font-semibold leading-snug tracking-tight text-[#111827]">
              {title}
            </p>
          )}
          <p className="text-[12.5px] leading-relaxed text-[#374151]">{message}</p>
          {hint && (
            <p className="text-[12px] leading-relaxed text-[#6B7280]">{hint}</p>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error message"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
