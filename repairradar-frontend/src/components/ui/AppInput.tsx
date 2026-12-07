import * as React from 'react';
import { cn } from '@/lib/utils';

export interface AppInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
}

export const AppInput = React.forwardRef<HTMLInputElement, AppInputProps>(
  ({ className, label, hint, error, id, leftAddon, rightAddon, required, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;

    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]"
          >
            <span>
              {label}
              {required && <span className="ml-1 text-[#DC2626]" aria-hidden="true">*</span>}
            </span>
          </label>
        )}
        <div className="relative flex items-center">
          {leftAddon && (
            <div className="pointer-events-none absolute left-3 flex items-center text-[var(--text-muted)]">
              {leftAddon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            required={required}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? errorId : hint ? hintId : undefined}
            className={cn(
              'flex h-10 w-full rounded-[8px] border bg-white px-3 py-2 text-sm text-[#1A1A1A] placeholder:text-[#8E8E93] transition-colors duration-150',
              'border-[#E2E2E5] focus:border-[#212121] focus:outline-none focus:ring-2 focus:ring-[#212121]/10',
              'disabled:cursor-not-allowed disabled:bg-[#F7F7F8] disabled:opacity-70',
              leftAddon && 'pl-9',
              rightAddon && 'pr-9',
              error && 'border-[#C9252B] focus:border-[#C9252B] focus:ring-[#C9252B]/15',
              className
            )}
            {...props}
          />
          {rightAddon && (
            <div className="absolute right-2.5 flex items-center text-[var(--text-muted)]">
              {rightAddon}
            </div>
          )}
        </div>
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

AppInput.displayName = 'AppInput';
