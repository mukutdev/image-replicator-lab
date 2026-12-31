import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp } from "lucide-react";
import { PageContainer, SectionCard } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { ListState, useAdminId } from "@/components/admin/LiveAdmin";
import { QueueList } from "@/components/whatsapp/QueueList";
import {
  adminCompanyMove,
  adminQueueHold,
  adminQueueMove,
  adminQueueQuery,
  nextPostLine,
  nyTime,
} from "@/lib/whatsapp-queue";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/whatsapp-queue")({
  head: () =>
    pageHead(
      "Admin · WhatsApp queue",
      "Every company's daily WhatsApp queue, send order and what went out.",
    ),
  component: Page,
});

const err = (e: unknown) => (e instanceof Error ? e.message : "That didn't go through. Try again.");

function Page() {
  const id = useAdminId();
  const qc = useQueryClient();
  const q = useQuery({ ...adminQueueQuery(id), enabled: !!id });
  const done = () => void qc.invalidateQueries({ queryKey: adminQueueQuery(id).queryKey });
  const opts = { onSettled: done, onError: (e: unknown) => toast.error(err(e)) };
  const move = useMutation({
    mutationFn: (v: { co: string; job: string; dir: -1 | 1 }) => adminQueueMove(v.co, v.job, v.dir),
    ...opts,
  });
  const hold = useMutation({
    mutationFn: (v: { co: string; job: string; remove: boolean }) =>
      adminQueueHold(v.co, v.job, v.remove),
    ...opts,
  });
  const coMove = useMutation({
    mutationFn: (v: { co: string; dir: -1 | 1 }) => adminCompanyMove(v.co, v.dir),
    ...opts,
  });
  const busy = move.isPending || hold.isPending || coMove.isPending;
  const list = q.data?.companies ?? [];
  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader
        title="WhatsApp queue"
        description="Daily WhatsApp posts: one company per run from 9:30 AM New York time, 90 minutes apart. Approval by text is the only way into a queue."
      />
      <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
      {q.data ? (
        <>
          <SectionCard title="Company send order">
            {!list.length ? (
              <p className="text-sm text-muted-foreground">
                No company has daily WhatsApp posts on its plan.
              </p>
            ) : (
              <ol
                aria-label="Company send order"
                className="divide-y divide-border rounded-lg border border-border"
              >
                {list.map((c, i) => (
                  <li
                    key={c.company_id}
                    className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center"
                  >
                    <span className="nums w-6 text-sm font-semibold text-muted-foreground">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">{c.company}</p>
                      <p className="text-xs text-muted-foreground">
                        {nextPostLine({
                          per_day: c.per_day,
                          next_send_at: c.next_send_at,
                          sent_today_at: c.sent_today_at,
                          waiting: c.waiting,
                        })}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        size="icon"
                        variant="outline"
                        aria-label={`Move ${c.company} up`}
                        disabled={busy || i === 0}
                        onClick={() => coMove.mutate({ co: c.company_id, dir: -1 })}
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        aria-label={`Move ${c.company} down`}
                        disabled={busy || i === list.length - 1}
                        onClick={() => coMove.mutate({ co: c.company_id, dir: 1 })}
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>
          {list.map((c) => (
            <SectionCard key={c.company_id} title={`${c.company} · ${c.per_day} per day`}>
              <QueueList
                label={`${c.company} queue`}
                items={c.items}
                perDay={c.per_day}
                busy={busy}
                onMove={(job, dir) => move.mutate({ co: c.company_id, job, dir })}
                onHold={(job, remove) => hold.mutate({ co: c.company_id, job, remove })}
              />
            </SectionCard>
          ))}
          <SectionCard title="Sent in the last 7 days">
            {!q.data.sent.length ? (
              <p className="text-sm text-muted-foreground">Nothing sent yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {q.data.sent.map((s) => (
                  <li
                    key={s.company + s.sent_at}
                    className="flex flex-col gap-1 py-2 text-sm sm:flex-row sm:items-start sm:gap-3"
                  >
                    <span className="w-44 shrink-0 text-xs text-muted-foreground">
                      {nyTime(s.sent_at)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-ink">{s.company}</span> ·{" "}
                      {s.titles.join(", ")}
                    </span>
                    <span
                      className={
                        s.delivery && s.delivery !== "ok"
                          ? "text-xs font-semibold text-destructive"
                          : "text-xs text-muted-foreground"
                      }
                    >
                      {s.delivery === "ok"
                        ? "Delivered to sender"
                        : s.delivery
                          ? `Problem: ${s.delivery}`
                          : "Sent"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </>
      ) : null}
    </PageContainer>
  );
}
