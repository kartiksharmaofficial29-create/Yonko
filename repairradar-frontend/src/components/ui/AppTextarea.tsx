import * as React from 'react';
import { cn } from '@/lib/utils';

export interface AppTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const AppTextarea = React.forwardRef<HTMLTextAreaElement, AppTextareaProps>(
  ({ className, label, hint, error, id, required, rows = 4, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id ?? generatedId;
    const errorId = `${textareaId}-error`;
    const hintId = `${textareaId}-hint`;

    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-xs font-medium text-[var(--text-muted)]"
          >
            {label}
            {required && <span className="ml-1 text-[#DC2626]" aria-hidden="true">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          required={required}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn(
            'flex w-full rounded-[8px] border bg-white px-3 py-2.5 text-sm text-[#1A1A1A] placeholder:text-[#8E8E93] transition-colors duration-150',
            'border-[#E2E2E5] focus:border-[#212121] focus:outline-none focus:ring-2 focus:ring-[#212121]/10',
            'disabled:cursor-not-allowed disabled:bg-[#F7F7F8] disabled:opacity-70',
            error && 'border-[#D96B54] focus:border-[#D96B54] focus:ring-[#D96B54]/15',
            className
          )}
          {...props}
        />
        {error ? (
          <p id={errorId} role="alert" className="text-xs text-[#DC2626]">
            {error}
          </p>
        ) : hint ? (
          <p id={hintId} className="text-xs text-[var(--text-muted)]">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
);

AppTextarea.displayName = 'AppTextarea';
