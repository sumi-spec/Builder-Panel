import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-brand-line bg-brand-soft text-brand-ink',
        secondary: 'border-border bg-surface-2 text-ink-2',
        success: 'border-emerald-500/30 bg-[var(--success-soft)] text-[var(--success)]',
        warning: 'border-amber-500/30 bg-[var(--warning-soft)] text-[var(--warning)]',
        destructive: 'border-red-500/30 bg-[var(--danger-soft)] text-[var(--danger)]',
        info: 'border-blue-500/30 bg-[var(--info-soft)] text-[var(--info)]',
        outline: 'border-border text-ink',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
