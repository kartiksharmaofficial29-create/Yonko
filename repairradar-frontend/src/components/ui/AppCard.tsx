import * as React from 'react';
import { cn } from '@/lib/utils';

export interface AppCardProps extends React.HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  tone?: 'default' | 'muted' | 'dark';
}

export function AppCard({
  className,
  padded = true,
  tone = 'default',
  children,
  ...props
}: AppCardProps) {
  return (
    <div
      className={cn(
        'rounded-[12px] border transition-colors duration-150',
        tone === 'default' &&
          'border-[#EEEEEE] bg-white text-[#1A1A1A] shadow-[0_2px_8px_rgba(0,0,0,0.025)]',
        tone === 'muted' && 'border-[#EEEEEE] bg-[#F7F7F8] text-[#1A1A1A]',
        tone === 'dark' && 'border-[#2B2B2B] bg-[#212121] text-white',
        padded && 'p-5',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
