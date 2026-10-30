import { cn } from "@/lib/utils";

/** Small "Sample" tag for anything with is_demo = true. Renders nothing otherwise. */
export function SampleTag({ isDemo = true, className }: { isDemo?: boolean | null; className?: string }) {
  if (!isDemo) return null;
  return (
    <span
      title="Sample content from JobsAnytime"
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground",
        className,
      )}
    >
      Sample
    </span>
  );
}
