import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Checkbox({
  checked,
  onCheckedChange,
  id,
  label,
  error,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  label: React.ReactNode;
  error?: string;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-start gap-2.5">
        <CheckboxPrimitive.Root
          id={id}
          checked={checked}
          disabled={disabled}
          onCheckedChange={(val) => onCheckedChange(val === true)}
          className={cn(
            'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-input)] transition-colors',
            'data-[state=checked]:border-[#1C5D43] data-[state=checked]:bg-[#1C5D43] data-[state=checked]:text-white',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C5D43]'
          )}
        >
          <CheckboxPrimitive.Indicator>
            <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
          </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
        <label htmlFor={id} className="cursor-pointer text-xs leading-relaxed text-[var(--text-muted)]">
          {label}
        </label>
      </div>
      {error && (
        <p role="alert" className="text-xs text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}
