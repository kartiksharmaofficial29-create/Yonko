import * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface AppSelectProps {
  label?: string;
  value?: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function AppSelect({
  label,
  value,
  onValueChange,
  options,
  placeholder = 'Select option',
  error,
  hint,
  disabled,
  required,
  className,
  ariaLabel,
}: AppSelectProps) {
  const triggerId = React.useId();

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={triggerId}
          className="block text-xs font-medium text-[var(--text-muted)]"
        >
          {label}
          {required && <span className="ml-1 text-[#DC2626]" aria-hidden="true">*</span>}
        </label>
      )}
      <SelectPrimitive.Root value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectPrimitive.Trigger
          id={triggerId}
          aria-label={ariaLabel ?? label}
          aria-invalid={error ? 'true' : undefined}
          className={cn(
            'flex h-10 w-full items-center justify-between rounded-[6px] border bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] transition-colors duration-150',
            'border-[var(--border-strong)] focus:border-[#1C5D43] focus:outline-none focus:ring-2 focus:ring-[#1C5D43]/15',
            'disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-[var(--text-muted)]',
            error && 'border-[#DC2626]'
          )}
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={4}
            className="z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-lg animate-in fade-in-0 zoom-in-95"
          >
            <SelectPrimitive.Viewport className="p-1">
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className="relative flex cursor-pointer select-none items-center justify-between rounded-[4px] px-2.5 py-2 text-sm outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-[#E9F3EE] data-[highlighted]:text-[#1C5D43] data-[disabled]:opacity-40"
                >
                  <div className="flex flex-col">
                    <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                    {option.description && (
                      <span className="text-xs text-[var(--text-muted)]">{option.description}</span>
                    )}
                  </div>
                  <SelectPrimitive.ItemIndicator className="ml-2">
                    <Check className="h-3.5 w-3.5 text-[#1C5D43]" aria-hidden="true" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {error ? (
        <p role="alert" className="text-xs text-[#DC2626]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--text-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}
