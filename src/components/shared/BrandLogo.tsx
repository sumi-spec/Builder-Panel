import { cn } from '@/lib/utils';

export function BrandLogo({
  subtitle = 'Builder Panel',
  compact = false,
  className,
}: {
  subtitle?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#101418] text-brand shadow-sm ring-1 ring-white/10">
        <span className="text-lg font-extrabold leading-none tracking-tight">B</span>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-base font-extrabold tracking-tight text-ink">
            Build<span className="text-brand">More</span>
          </span>
          <span className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {subtitle}
          </span>
        </div>
      )}
    </div>
  );
}
