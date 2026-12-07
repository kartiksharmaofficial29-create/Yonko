import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const appButtonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[8px] font-sans text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#212121] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none',
  {
    variants: {
      variant: {
        primary:
          'bg-[#212121] text-white hover:bg-[#363636] active:bg-[#171717] border border-[#212121] font-medium',
        secondary:
          'bg-[#F7F7F8] text-[#1A1A1A] hover:bg-[#EFEFF1] border border-[#E2E2E5]',
        outline:
          'bg-white text-[#262626] border border-[#EAEAEA] hover:bg-[#F7F7F8] shadow-[0_1px_2px_rgba(0,0,0,0.03)]',
        ghost:
          'bg-transparent text-[#525252] hover:bg-[#F7F7F8] hover:text-[#1A1A1A] border border-transparent',
        danger:
          'bg-[#B91C1C] text-white hover:bg-[#991B1B] border border-[#B91C1C] font-medium',
        lightSolid:
          'bg-white text-[#1A1A1A] hover:bg-[#F7F7F8] border border-[#EAEAEA] font-medium',
      },
      size: {
        sm: 'h-9 sm:h-8 px-3 text-xs',
        md: 'h-10 px-4 text-sm',
        lg: 'h-11 px-5 text-sm',
        icon: 'h-10 w-10 sm:h-9 sm:w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface AppButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof appButtonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
  loadingText?: string;
}

export const AppButton = React.forwardRef<HTMLButtonElement, AppButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      isLoading = false,
      loadingText,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button';

    if (asChild) {
      return (
        <Comp
          className={cn(appButtonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Comp>
      );
    }

    return (
      <Comp
        className={cn(appButtonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              {loadingText ?? children}
            </span>
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);

AppButton.displayName = 'AppButton';
