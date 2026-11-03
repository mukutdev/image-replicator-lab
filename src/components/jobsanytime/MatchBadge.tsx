import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { matchTierLabels, type MatchTier } from "@/mocks";
import { HelpTip } from "./HelpTip";

const tierStyles: Record<MatchTier, string> = {
  strong: "bg-match-strong text-match-strong-foreground",
  good: "bg-match-good text-match-good-foreground",
  potential: "bg-match-potential text-match-potential-foreground",
};

interface MatchBadgeProps {
  tier: MatchTier;
  /** Kept for data compatibility; numbers are never shown. */
  score?: number | undefined;
  reasons?: string[] | undefined;
  className?: string | undefined;
}

/** Tier-only badge. Hover or tap shows the full reasons list. */
export function MatchBadge({ tier, reasons, className }: MatchBadgeProps) {
  const [open, setOpen] = useState(false);
  const badge = (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", tierStyles[tier], className)}>
      <Sparkles className="size-3.5" aria-hidden />
      {matchTierLabels[tier]}
      <HelpTip text="Strong / Good / Potential is based on work history, skills, location and chosen fields" />
    </span>
  );

  if (!reasons?.length) return badge;

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setOpen((o) => !o); } }}
            className="inline-flex cursor-help rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {badge}
          </span>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs">
          <p className="mb-1 font-semibold">Why this match</p>
          <ul className="space-y-1">
            {reasons.map((reason) => (
              <li key={reason} className="flex items-start gap-1.5">
                <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
