import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { MotionCard } from "@/components/motion/Framer";

type TrendDirection = "up" | "down" | "flat";

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string | undefined;
  icon?: LucideIcon | undefined;
  /** Small 12px delta under the value. */
  trend?: { value: string; direction: TrendDirection } | undefined;
  onClick?: (() => void) | undefined;
  className?: string | undefined;
  index?: number;
}

const trendTone: Record<TrendDirection, string> = {
  up: "text-success-fg",
  down: "text-danger-fg",
  flat: "text-muted-foreground",
};

const TrendIcon: Record<TrendDirection, LucideIcon> = {
  up: ArrowUpRight,
  down: ArrowDownRight,
  flat: Minus,
};

/** Label 13px muted, value 24px semibold tabular, optional muted icon and 12px trend. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  trend,
  onClick,
  className,
  index = 0,
}: StatCardProps) {
  const Trend = trend ? TrendIcon[trend.direction] : null;
  return (
    <MotionCard
      index={index}
      className={cn(
        "rounded-xl border border-border bg-surface p-4 shadow-card transition-shadow duration-200 ease-out",
        onClick ? "cursor-pointer md:hover:shadow-raised" : "md:hover:shadow-raised",
        className,
      )}
    >
      <div
        className="flex items-start justify-between gap-2"
        {...(onClick
          ? {
              role: "button",
              tabIndex: 0,
              onClick,
              onKeyDown: (event: React.KeyboardEvent) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onClick();
                }
              },
            }
          : {})}
      >
        <p className="text-caption text-muted-foreground">{label}</p>
        {Icon ? <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden /> : null}
      </div>
      <p className="nums mt-2 text-h1 font-semibold text-ink">{value}</p>
      {trend ? (
        <p className={cn("mt-1 flex items-center gap-1 text-caption font-medium", trendTone[trend.direction])}>
          {Trend ? <Trend className="size-3.5 shrink-0" aria-hidden /> : null}
          {trend.value}
        </p>
      ) : null}
      {hint ? <p className="mt-1 text-caption text-muted-foreground">{hint}</p> : null}
    </MotionCard>
  );
}
