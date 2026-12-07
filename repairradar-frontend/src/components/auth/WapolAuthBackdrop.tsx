import * as React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface WapolAuthBackdropProps {
  topTag?: string;
  backTo?: string;
  backLabel?: string;
  leftMeta?: string;
  rightMeta?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function WapolAuthBackdrop({
  backTo = '/',
  backLabel = '← Back to WAPOL',
  maxWidthClass = 'max-w-[920px]',
  children,
}: WapolAuthBackdropProps) {
  return (
    <div
      className="relative min-h-screen overflow-x-hidden py-6 sm:py-10 md:py-12 px-3 sm:px-5 md:px-8 flex flex-col items-center justify-center font-sans antialiased text-[#1A1A1A]"
      style={{
        backgroundColor: '#EAEAE6',
        backgroundImage:
          'radial-gradient(ellipse at 50% 40%, #F5F5F3 0%, #EAEAE6 58%, #DFDFDA 100%)',
      }}
    >
      {/* Subtle Background Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(17, 22, 19, 0.028) 1px, transparent 1px), linear-gradient(to bottom, rgba(17, 22, 19, 0.028) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top Navigation Link */}
      <div
        className={cn(
          'relative z-10 w-full mb-4 flex items-center justify-end px-1',
          maxWidthClass
        )}
      >
        <Link
          to={backTo}
          className="text-xs font-medium text-[#525A55] hover:text-[#1A1A1A] transition-colors"
        >
          {backLabel}
        </Link>
      </div>

      <div className={cn('relative z-10 w-full', maxWidthClass)}>{children}</div>
    </div>
  );
}
