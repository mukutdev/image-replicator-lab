import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Form pages: form on the left (max 760px), sticky helper column on the right from 1280px; one column below. */
export function FormLayout({ aside, children, className }: { aside?: ReactNode; children: ReactNode; className?: string }) {
  if (!aside) return <div className={cn("max-w-[760px] space-y-6", className)}>{children}</div>;
  return (
    <div className={cn("grid gap-6 xl:grid-cols-[minmax(0,760px)_minmax(300px,1fr)] xl:items-start", className)}>
      <div className="min-w-0 space-y-6">{children}</div>
      <aside className="min-w-0 space-y-4 xl:sticky xl:top-20">{aside}</aside>
    </div>
  );
}
