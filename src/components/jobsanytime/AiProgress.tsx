import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export const AI_GENERATE_STEPS = [
  "Reading your description…",
  "Choosing the best category…",
  "Writing responsibilities & requirements…",
  "Adding pay & schedule…",
  "Final touches…",
];

export const AI_REWRITE_STEPS = ["Rewriting…", "Polishing the wording…", "Almost done…"];

/**
 * Branded AI loader: a progress bar that eases toward 90% while waiting
 * (it completes when the parent hides it on success) plus rotating step messages.
 */
export function AiProgress({ active, steps, className }: { active: boolean; steps: string[]; className?: string }) {
  const [pct, setPct] = useState(0);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!active) {
      setPct(0);
      setStep(0);
      return;
    }
    const ease = setInterval(() => setPct((p) => p + (90 - p) * 0.06), 200);
    const rotate = setInterval(() => setStep((i) => (i + 1) % steps.length), 1800);
    return () => {
      clearInterval(ease);
      clearInterval(rotate);
    };
  }, [active, steps.length]);

  if (!active) return null;

  return (
    <div className={cn("rounded-lg border border-primary/20 bg-primary/5 p-3", className)} role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-sm font-medium text-ink">
        <Sparkles className="size-4 shrink-0 animate-pulse text-primary motion-reduce:animate-none" aria-hidden />
        <span key={step} className="animate-page-in">{steps[step]}</span>
        <span className="nums ml-auto shrink-0 text-xs text-muted-foreground">{Math.round(pct)}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary/15">
        <div className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
