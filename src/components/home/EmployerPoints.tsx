import { Check, Sparkles } from "lucide-react";
import { EMPLOYER_POINTS, EMPLOYER_SPECIAL } from "@/lib/home-copy";
import { cn } from "@/lib/utils";

/** Shared "For employers" checklist + TorahAnytime note (homepage block and /employers). */
export function EmployerPoints({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const dark = tone === "dark";
  return (
    <div className={className}>
      <ul className="space-y-3">
        {EMPLOYER_POINTS.map((p) => (
          <li key={p} className={cn("flex gap-3 text-base", dark ? "text-ink-foreground/90" : "text-foreground")}>
            <span className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full", dark ? "bg-hero-accent/20 text-hero-accent" : "bg-primary/10 text-primary")}><Check className="size-4" aria-hidden /></span>
            <span>{p}</span>
          </li>
        ))}
      </ul>
      <p className={cn("mt-5 flex items-start gap-3 rounded-xl border p-4 text-base font-semibold", dark ? "border-featured/40 bg-featured/15 text-ink-foreground" : "border-featured/40 bg-featured-bg text-ink")}>
        <Sparkles className={cn("mt-0.5 size-5 shrink-0", dark ? "text-featured" : "text-featured-fg")} aria-hidden />
        <span>+ {EMPLOYER_SPECIAL}</span>
      </p>
    </div>
  );
}
