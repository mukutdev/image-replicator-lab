import { Sparkles } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { matchTierLabels, type MatchTier } from "@/mocks";

const tierStyles: Record<MatchTier, string> = {
  strong: "bg-match-strong text-match-strong-foreground",
  good: "bg-match-good text-match-good-foreground",
  potential: "bg-match-potential text-match-potential-foreground",
};

interface MatchBadgeProps {
  tier: MatchTier;
  score?: number;
  reasons?: string[];
  className?: string;
}

export function MatchBadge({ tier, score, reasons, className }: MatchBadgeProps) {
  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold",
        tierStyles[tier],
        className,
      )}
    >
      <Sparkles className="size-3.5" aria-hidden />
      {matchTierLabels[tier]}
      {typeof score === "number" ? <span className="nums opacity-80">{score}%</span> : null}
    </span>
  );

  if (!reasons?.length) return badge;

  return (
    <TooltipProvider delayDuration={150}>
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="cursor-help focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full">
          {badge}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <p className="mb-1 font-semibold">Why this match</p>
        <ul className="space-y-1">
          {reasons.map((reason) => (
            <li key={reason} className="flex gap-1.5">
              <span aria-hidden>•</span>
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
    </TooltipProvider>
  );
}
