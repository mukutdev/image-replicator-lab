import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { QueueItem } from "@/lib/whatsapp-queue";

/** Shared by Employer → WhatsApp queue and Admin → WhatsApp queue. Server decides; this only sends the action. */
export function QueueList({
  items,
  perDay,
  busy,
  onMove,
  onHold,
  label,
}: {
  items: QueueItem[];
  perDay: number;
  busy: boolean;
  onMove: (jobId: string, dir: -1 | 1) => void;
  onHold: (jobId: string, remove: boolean) => void;
  label: string;
}) {
  const queued = items.filter((i) => !i.removed);
  const held = items.filter((i) => i.removed);
  if (!items.length) return <p className="text-sm text-muted-foreground">Nothing waiting.</p>;
  return (
    <div className="space-y-3">
      {queued.length ? (
        <ol aria-label={label} className="divide-y divide-border rounded-lg border border-border">
          {queued.map((i, idx) => (
            <li
              key={i.job_id}
              className={cn(
                "flex flex-col gap-2 p-3 sm:flex-row sm:items-center",
                i.next_batch && "bg-primary/5",
              )}
            >
              <span className="nums w-6 shrink-0 text-sm font-semibold text-muted-foreground">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">
                  {i.slug ? (
                    <a
                      className="hover:underline"
                      href={`/jobs/${i.slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {i.title}
                    </a>
                  ) : (
                    i.title
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {i.next_batch ? "Goes out in the next post" : `Waiting · ${perDay} per day`}
                </p>
              </div>
              <div className="flex gap-1.5">
                <Button
                  size="icon"
                  variant="outline"
                  aria-label={`Move ${i.title} up`}
                  disabled={busy || idx === 0}
                  onClick={() => onMove(i.job_id, -1)}
                >
                  <ArrowUp className="size-4" />
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  aria-label={`Move ${i.title} down`}
                  disabled={busy || idx === queued.length - 1}
                  onClick={() => onMove(i.job_id, 1)}
                >
                  <ArrowDown className="size-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => onHold(i.job_id, true)}
                >
                  Remove from groups
                </Button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">Nothing waiting for the groups.</p>
      )}
      {held.length ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Removed from groups (still on the website)
          </p>
          <ul className="divide-y divide-border rounded-lg border border-dashed border-border">
            {held.map((i) => (
              <li key={i.job_id} className="flex items-center gap-2 p-3">
                <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{i.title}</p>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => onHold(i.job_id, false)}
                >
                  Put back
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
