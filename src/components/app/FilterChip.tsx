import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FilterChipProps {
  selected: boolean;
  onClick?: (() => void) | undefined;
  children: ReactNode;
  /** Count shown in a small trailing pill. */
  count?: number | undefined;
  /** Keeps the count skeleton honest while the list loads. */
  loading?: boolean | undefined;
  className?: string | undefined;
  type?: "button" | "submit" | "reset";
  role?: "tab" | "button";
  id?: string | undefined;
  "aria-controls"?: string | undefined;
}

/** Selectable filter chip (status tabs, view toggles). Never a plain badge. */
export function FilterChip({
  selected,
  onClick,
  children,
  count,
  loading,
  className,
  type = "button",
  role = "button",
  id,
  ...rest
}: FilterChipProps) {
  return (
    <button
      type={type}
      id={id}
      role={role}
      aria-selected={role === "tab" ? selected : undefined}
      aria-pressed={role === "button" ? selected : undefined}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm font-medium transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2",
        selected
          ? "border-primary bg-brand-50 text-brand-700"
          : "border-input bg-surface text-ink-soft hover:bg-muted hover:text-ink",
        className,
      )}
      {...rest}
    >
      {children}
      {loading ? (
        <span className="nums h-3 w-5 rounded bg-muted" aria-hidden />
      ) : count !== undefined ? (
        <span
          className={cn(
            "nums rounded-full px-1.5 text-xs",
            selected ? "bg-brand-100 text-brand-700" : "bg-muted text-muted-foreground",
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}
