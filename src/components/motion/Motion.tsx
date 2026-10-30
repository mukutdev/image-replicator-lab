import { type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { Check, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { FadeUp } from "./Framer";

/** Re-runs a 200ms fade + slight rise whenever the path changes. */
export function PageTransition({ children, className, variant = "page" }: {
  children: ReactNode; className?: string; variant?: "page" | "step";
}) {
  const path = useLocation({ select: (l) => l.pathname });
  return (
    variant === "step"
      ? <div key={path} className={cn("animate-step-in", className)}>{children}</div>
      : <FadeUp key={path} className={className}>{children}</FadeUp>
  );
}

const STEPS = ["Account", "Confirm email", "Get started"];

/** Small 1-2-3 indicator for the sign-up flow. */
export function StepIndicator({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol aria-label={`Step ${step} of 3`} className="mb-6 flex items-center gap-2">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const on = n === step;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={on ? "step" : undefined}>
            <span className={cn("flex size-6 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-200",
              done ? "bg-primary text-primary-foreground" : on ? "bg-primary/10 text-primary ring-1 ring-primary" : "bg-muted text-muted-foreground")}>
              {done ? <Check className="size-3.5" aria-hidden /> : n}
            </span>
            <span className={cn("hidden text-xs font-medium sm:inline", on ? "text-ink" : "text-muted-foreground")}>{label}</span>
            {n < 3 ? <span className={cn("h-px w-6 transition-colors duration-200", done ? "bg-primary" : "bg-border")} aria-hidden /> : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Short success moment shown before moving on. Overlays without shifting layout. */
export function SuccessOverlay({ show, label }: { show: boolean; label: string }) {
  if (!show) return null;
  return (
    <div role="status" className="animate-page-in absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-xl bg-surface/95">
      <span className="animate-pop flex size-14 items-center justify-center rounded-full bg-emerald text-emerald-foreground">
        <Check className="size-7" aria-hidden />
      </span>
      <p className="font-semibold text-ink">{label}</p>
    </div>
  );
}

export function EnvelopeIcon() {
  return (
    <div className="animate-pop relative mx-auto flex size-16 items-center justify-center rounded-full bg-primary/10">
      <Mail className="animate-float-soft size-8 text-primary" aria-hidden />
      <span className="absolute -bottom-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full bg-emerald text-emerald-foreground ring-2 ring-surface">
        <Check className="size-3.5" aria-hidden />
      </span>
    </div>
  );
}

export const SUCCESS_MS = 600;
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
