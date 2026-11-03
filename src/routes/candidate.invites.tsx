import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { MailOpen } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { declineJobInvite, INVITE_STATUS_LABEL, myInvitesQuery, type JobInvite } from "@/lib/matching";
import { seekerStartConversation } from "@/lib/messaging";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/candidate/invites")({
  head: () => pageHead("Invitations", "Employers who invited you to apply to their jobs."),
  loader: ({ context }) => context.queryClient.ensureQueryData(myInvitesQuery(context.session.userId)),
  component: CandidateInvites,
});

const STATUS_CLASS: Record<JobInvite["status"], string> = {
  sent: "bg-primary/10 text-primary",
  applied: "bg-match-strong text-match-strong-foreground",
  declined: "bg-muted text-muted-foreground",
};

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function CandidateInvites() {
  const { session } = Route.useRouteContext();
  const { data: invites } = useSuspenseQuery(myInvitesQuery(session.userId));
  const qc = useQueryClient();
  const navigate = useNavigate();

  const message = useMutation({
    mutationFn: (jobId: string) => seekerStartConversation(jobId),
    onSuccess: (id) => void navigate({ to: "/candidate/messages", search: { c: id } }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  const decline = useMutation({
    mutationFn: (id: string) => declineJobInvite(id),
    onSuccess: () => {
      toast.success("Invitation declined");
      void qc.invalidateQueries({ queryKey: ["candidate", "invites", session.userId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Invitations" description="Employers who invited you to apply, newest first." />

      {!invites.length ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
          <MailOpen className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <p className="mt-2 font-semibold text-ink">No invitations yet.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Turn on "Let employers find my profile" in your <Link to="/candidate/profile" className="font-medium text-primary hover:underline">profile</Link> so employers can invite you.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {invites.map((inv) => {
            const open = inv.job_status === "active";
            return (
              <li key={inv.id} className="rounded-xl border border-border bg-surface p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{inv.job_title}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {inv.company_name || "Employer"}{[inv.city, inv.state].filter(Boolean).length ? ` · ${[inv.city, inv.state].filter(Boolean).join(", ")}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_CLASS[inv.status])}>{INVITE_STATUS_LABEL[inv.status]}</span>
                    <span className="nums text-xs text-muted-foreground">{fmtDay(inv.created_at)}</span>
                  </div>
                </div>

                {inv.message ? (
                  <blockquote className="mt-3 rounded-lg border-l-2 border-primary/40 bg-background px-3 py-2 text-sm italic text-foreground">“{inv.message}”</blockquote>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {open ? (
                    <Button asChild size="sm">
                      <Link to="/jobs/$slug" params={{ slug: inv.job_slug }}>View job & apply</Link>
                    </Button>
                  ) : (
                    <span className="text-sm text-muted-foreground">This job is no longer open</span>
                  )}
                  {inv.status === "sent" ? (
                    <Button size="sm" variant="outline" loading={decline.isPending && decline.variables === inv.id} onClick={() => decline.mutate(inv.id)}>
                      Not interested
                    </Button>
                  ) : null}
                  <Button size="sm" variant="ghost" disabled={message.isPending} onClick={() => message.mutate(inv.job_id)}>
                    Message employer
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
