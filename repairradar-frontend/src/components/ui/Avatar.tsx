import { cn, getInitials } from '@/lib/utils';

export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name?: string | null;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 text-[11px]'
      : size === 'lg'
      ? 'h-12 w-12 text-sm'
      : 'h-9 w-9 text-xs';

  if (src) {
    return (
      <img
        src={src}
        alt={name ? `${name} avatar` : 'User avatar'}
        className={cn(
          'shrink-0 rounded-[4px] border border-[var(--border-subtle)] object-cover',
          sizeClass,
          className
        )}
      />
    );
  }

  return (
    <span
      aria-label={name ?? 'User initials'}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[4px] border border-[#C5DDD1] bg-[#E9F3EE] font-mono font-semibold text-[#1C5D43]',
        sizeClass,
        className
      )}
    >
      {getInitials(name)}
    </span>
  );
}
