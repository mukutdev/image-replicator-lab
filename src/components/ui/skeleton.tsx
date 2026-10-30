import { cn } from "@/lib/utils";

/** Shimmer placeholder (static tint with reduced motion). */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("skeleton-shimmer rounded-md", className)} {...props} />;
}

export { Skeleton };
