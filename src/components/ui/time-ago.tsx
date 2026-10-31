import { timeAgo } from "@/lib/time";

/** Relative time ("2h ago") with the full date on hover. */
export function TimeAgo({ iso, className }: { iso: string; className?: string }) {
  const d = new Date(iso);
  const full = Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  return (
    <time dateTime={iso} title={full} className={className}>
      {timeAgo(iso)}
    </time>
  );
}
