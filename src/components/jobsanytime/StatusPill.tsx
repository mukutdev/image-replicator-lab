import { cn } from "@/lib/utils";
import type { ApplicationStatus } from "@/mocks";

const statusConfig: Record<ApplicationStatus, { label: string; className: string }> = {
  submitted: { label: "Submitted", className: "bg-muted text-muted-foreground" },
  reviewing: { label: "In review", className: "bg-match-good text-match-good-foreground" },
  interview: { label: "Interview", className: "bg-match-potential text-match-potential-foreground" },
  offer: { label: "Offer", className: "bg-featured/20 text-ink" },
  hired: { label: "Hired", className: "bg-match-strong text-match-strong-foreground" },
  rejected: { label: "Not selected", className: "bg-destructive/10 text-destructive" },
  withdrawn: { label: "Withdrawn", className: "bg-muted text-muted-foreground" },
};

export function StatusPill({
  status,
  className,
  label,
}: {
  status: ApplicationStatus;
  label?: string | undefined;
  className?: string;
}) {
  const config = statusConfig[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold",
        config.className,
        className,
      )}
    >
      {label ?? config.label}
    </span>
  );
}
