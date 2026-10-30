import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { MotionCard } from "@/components/motion/Framer";

interface StatTileProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  className?: string;
}

export function StatTile({ label, value, hint, icon: Icon, className, index = 0 }: StatTileProps & { index?: number }) {
  return (
    <MotionCard index={index} className={cn("rounded-xl border border-border bg-surface p-4 transition-shadow duration-200 hover:shadow-card-hover", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        {Icon ? <Icon className="size-5 text-primary" aria-hidden /> : null}
      </div>
      <p className="nums mt-2 text-xl font-bold text-ink">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </MotionCard>
  );
}
