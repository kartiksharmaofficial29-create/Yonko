import { cn } from '@/lib/utils';

export function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  className,
  dark = false,
}: {
  index?: string;
  eyebrow: string;
  title: string;
  description?: string;
  className?: string;
  dark?: boolean;
}) {
  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.14em]">
        {index && <span className="text-[#1C5D43] font-semibold">{index}</span>}
        <span className={dark ? 'text-[#939A95]' : 'text-[#646B66]'}>{eyebrow}</span>
      </div>
      <h2
        className={cn(
          'font-editorial text-3xl font-bold leading-[1.1] tracking-tight sm:text-4xl',
          dark ? 'text-[#F2F3EF]' : 'text-[#111613]'
        )}
      >
        {title}
      </h2>
      {description && (
        <p
          className={cn(
            'max-w-2xl text-base leading-relaxed',
            dark ? 'text-[#A3AAA5]' : 'text-[#646B66]'
          )}
        >
          {description}
        </p>
      )}
    </div>
  );
}
