import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageContainer, SectionCard } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Skeleton } from "@/components/ui/skeleton";
import { QueueList } from "@/components/whatsapp/QueueList";
import {
  employerQueueHold,
  employerQueueMove,
  employerQueueQuery,
  nextPostLine,
  nyTime,
} from "@/lib/whatsapp-queue";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/whatsapp-queue")({
  head: () =>
    pageHead(
      "WhatsApp queue",
      "Choose the order your approved jobs go out in the daily WhatsApp post.",
    ),
  component: Page,
});

const err = (e: unknown) => (e instanceof Error ? e.message : "That didn't go through. Try again.");

function Page() {
  const { session } = Route.useRouteContext();
  const qc = useQueryClient();
  const q = useQuery(employerQueueQuery(session.userId));
  const done = () =>
    void qc.invalidateQueries({ queryKey: employerQueueQuery(session.userId).queryKey });
  const move = useMutation({
    mutationFn: ({ id, dir }: { id: string; dir: -1 | 1 }) => employerQueueMove(id, dir),
    onSettled: done,
    onError: (e) => toast.error(err(e)),
  });
  const hold = useMutation({
    mutationFn: ({ id, remove }: { id: string; remove: boolean }) => employerQueueHold(id, remove),
    onSuccess: (_d, v) =>
      toast.success(
        v.remove ? "Removed from the groups. It stays on the website." : "Back in the queue",
      ),
    onSettled: done,
    onError: (e) => toast.error(err(e)),
  });
  const d = q.data;
  const waiting = d ? d.items.filter((i) => !i.removed).length : 0;
  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader
        title="WhatsApp queue"
        description="Jobs approved for the WhatsApp groups, in the order they go out."
      />
      {q.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : q.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {err(q.error)}
        </p>
      ) : d ? (
        <>
          <SectionCard title="Up next">
            <p className="mb-3 text-sm text-foreground">
              {nextPostLine({
                per_day: d.per_day,
                next_send_at: d.next_send_at,
                sent_today_at: d.sent_today_at,
                waiting,
              })}
            </p>
            {d.on_plan ? (
              <QueueList
                label="WhatsApp queue"
                items={d.items}
                perDay={d.per_day}
                busy={move.isPending || hold.isPending}
                onMove={(id, dir) => move.mutate({ id, dir })}
                onHold={(id, remove) => hold.mutate({ id, remove })}
              />
            ) : null}
            <p className="mt-3 text-xs text-muted-foreground">
              Posts go out once a day from 9:30 AM New York time, not on Shabbat or Yom Tov.
              Removing a job only keeps it out of the groups.
            </p>
          </SectionCard>
          {d.sent.length ? (
            <SectionCard title="Already posted">
              <ul className="divide-y divide-border">
                {d.sent.map((s) => (
                  <li
                    key={s.job_id + s.sent_at}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <span className="min-w-0 truncate text-ink">{s.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {nyTime(s.sent_at)}
                    </span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          ) : null}
        </>
      ) : null}
    </PageContainer>
  );
}
