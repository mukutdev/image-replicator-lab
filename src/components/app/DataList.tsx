import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DataListRow {
  label: ReactNode;
  value: ReactNode;
  className?: string | undefined;
}

/** Label/value rows: label left (muted), value right (ink), 1px separators, 16px gutters. */
export function DataList({
  rows,
  className,
}: {
  rows: DataListRow[];
  className?: string | undefined;
}) {
  return (
    <dl className={cn("divide-y divide-border rounded-xl border border-border bg-surface shadow-card", className)}>
      {rows.map((row, i) => (
        <div
          key={i}
          className={cn("flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4", row.className)}
        >
          <dt className="text-sm text-muted-foreground">{row.label}</dt>
          <dd className="text-sm font-medium text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
