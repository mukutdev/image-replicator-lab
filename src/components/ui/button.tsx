import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * One button, four sizes, six looks.
 * Sizes: sm 32px, default 36px, lg 40px, icon square. Coarse pointers get 44px
 * from the shared touch rule in styles.css.
 */
const buttonVariants = cva(
  "button-press inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-card hover:bg-primary-hover",
        success: "bg-emerald text-emerald-foreground shadow-card hover:bg-emerald-hover",
        destructive: "bg-destructive text-destructive-foreground shadow-card hover:bg-danger-fg",
        outline: "border border-input bg-surface text-ink shadow-card hover:bg-muted",
        secondary: "bg-secondary text-ink shadow-card hover:bg-border",
        ghost: "text-ink-soft hover:bg-muted hover:text-ink",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-10 rounded-lg px-6",
        icon: "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Shows a spinner + loadingText and disables the button. */
  loading?: boolean;
  loadingText?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, loadingText, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    if (asChild) {
      return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}>{children}</Comp>;
    }
    return (
      <button className={cn(buttonVariants({ variant, size, className }))} ref={ref}
        disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
        {loading ? <><Loader2 className="animate-spin" aria-hidden />{loadingText ?? children}</> : children}
      </button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
