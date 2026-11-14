import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageContainerSize = "narrow" | "default" | "wide";

const width: Record<PageContainerSize, string> = {
  narrow: "max-w-3xl",
  default: "max-w-6xl",
  wide: "max-w-7xl",
};

/** Page body: one max width, one gutter, one vertical rhythm. */
export function PageContainer({
  size = "default",
  className,
  children,
}: {
  size?: PageContainerSize;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full space-y-6 px-4 py-6 sm:px-6", width[size], className)}>
      {children}
    </div>
  );
}
