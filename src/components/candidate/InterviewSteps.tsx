import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
export function InterviewSteps({ step }: { step: 1 | 2 | 3 }) {
  return <ol aria-label="Interview steps" className="grid grid-cols-3 gap-2 border-b border-border pb-5 text-xs sm:text-sm">{["Get ready", "Answer", "Review & submit"].map((label, i) => <li key={label} aria-current={step === i + 1 ? "step" : undefined} className={cn("flex items-start gap-2", step === i + 1 ? "font-semibold text-primary" : "text-muted-foreground")}><span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full text-[11px]", step === i + 1 ? "bg-primary text-primary-foreground" : "bg-muted")}>{step > i + 1 ? <Check className="size-3" /> : i + 1}</span><span>{label}</span></li>)}</ol>;
}
