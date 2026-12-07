import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: 'left' | 'right';
  children: React.ReactNode;
  className?: string;
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  side = 'right',
  children,
  className,
}: DrawerProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#111613]/45 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            'fixed top-0 bottom-0 z-50 flex w-full max-w-[min(28rem,100vw)] max-h-[100dvh] flex-col border-[#EEEEEE] bg-white text-[#1A1A1A] shadow-2xl transition-transform duration-200',
            side === 'right' ? 'right-0 border-l' : 'left-0 border-r',
            className
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-4 sm:px-5 py-3.5 sm:py-4">
            <div className="min-w-0 space-y-0.5">
              <DialogPrimitive.Title className="truncate text-base font-semibold tracking-tight text-[#1A1A1A]">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="truncate text-xs text-[var(--text-muted)]">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              aria-label="Close drawer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
