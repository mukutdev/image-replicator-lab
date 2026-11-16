import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageContainerSize = "narrow" | "default" | "wide" | "full";

const width: Record<PageContainerSize, string> = {
  /** Forms and settings only. */
  narrow: "max-w-[760px]",
  /** Workspace pages: same 1280px as wide, left-aligned. */
  default: "max-w-[1280px]",
  wide: "max-w-[1280px]",
  /** Editors that should reach the right edge of the main area. */
  full: "max-w-none",
};

/** Page body: one max width, left-aligned in the main area, one gutter, one vertical rhythm. */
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
    <div className={cn("w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8", width[size], className)}>
      {children}
    </div>
  );
}
