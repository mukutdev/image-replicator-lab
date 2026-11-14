import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Status labels: 22px tall, 12px medium, full radius, soft background with dark
 * text, no border and no shadow. Pass `dot` for a leading status dot.
 */
const badgeVariants = cva(
  "inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        neutral: "bg-muted text-muted-foreground",
        brand: "bg-brand-50 text-brand-700",
        success: "bg-success-bg text-success-fg",
        warning: "bg-warning-bg text-warning-fg",
        danger: "bg-danger-bg text-danger-fg",
        info: "bg-info-bg text-info-fg",
        featured: "bg-featured-bg text-featured-fg",
        strong: "bg-match-strong text-match-strong-foreground",
        good: "bg-match-good text-match-good-foreground",
        potential: "bg-match-potential text-match-potential-foreground",
        secondary: "bg-secondary text-ink",
        destructive: "bg-danger-bg text-danger-fg",
        outline: "border border-input bg-surface text-ink",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

/** Leading dot uses the saturated colour of the variant, never the pale fill. */
const dotTone: Record<string, string> = {
  default: "bg-primary-foreground",
  neutral: "bg-muted-foreground",
  brand: "bg-brand-500",
  success: "bg-success-dot",
  warning: "bg-warning-dot",
  danger: "bg-danger-dot",
  info: "bg-info-dot",
  featured: "bg-featured-dot",
  strong: "bg-success-dot",
  good: "bg-info-dot",
  potential: "bg-match-potential-foreground",
  secondary: "bg-ink-soft",
  destructive: "bg-danger-dot",
  outline: "bg-ink-soft",
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {
  /** Renders a small leading dot in the variant's saturated colour. */
  dot?: boolean;
}

function Badge({ className, variant, dot, children, ...props }: BadgeProps) {
  return (
    <div data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot ? <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", dotTone[variant ?? "default"])} /> : null}
      {children}
    </div>
  );
}

export { Badge, badgeVariants };
