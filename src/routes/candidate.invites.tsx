import { useState } from "react";
import { PageContainer } from "@/components/app";
import { useQuery } from "@tanstack/react-query";
import { appliedJobsQuery } from "@/lib/db/applications";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { MailOpen } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { declineJobInvite, myInvitesQuery, type JobInvite } from "@/lib/matching";
import { pageHead } from "@/lib/seo";
import { CandidateJobCard } from "@/components/candidate/CandidateJobCard";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";

export const Route = createFileRoute("/candidate/invites")({
  head: () => pageHead("Invitations", "Employers who invited you to apply to their jobs."),
  loader: ({ context }) => context.queryClient.ensureQueryData(myInvitesQuery(context.session.userId)),
  component: CandidateInvites,
});


const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function CandidateInvites() {
  const { session } = Route.useRouteContext();
  const { data: invites } = useSuspenseQuery(myInvitesQuery(session.userId));
  const qc = useQueryClient();
  const applied = useQuery(appliedJobsQuery(session.userId));
  const [declining, setDeclining] = useState<JobInvite | null>(null);

  const decline = useMutation({
    mutationFn: (id: string) => declineJobInvite(id),
    onSuccess: () => {
      setDeclining(null);
      toast.success("Invitation declined");
      void qc.invalidateQueries({ queryKey: ["candidate", "invites", session.userId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  return (
    <PageContainer size="default" className="space-y-5">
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
        <div data-tour="invite-list" className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {invites.map((inv) => {
            const open = inv.job_status === "active";
            const didApply = inv.status === "applied" || !!applied.data?.some(a => a.job_id === inv.job_id);
            const canDecline = inv.status === "sent" && !didApply;
            return (
              <CandidateJobCard key={inv.id} userId={session.userId} closed={!open} applied={didApply} sentAt={`Sent ${fmtDay(inv.created_at)}${inv.status === "declined" ? " · Declined" : ""}`}
                job={{ id: inv.job_id, title: inv.job_title, slug: inv.job_slug, company: inv.company_name || "Employer", city: inv.city, state: inv.state, status: inv.job_status }}
                menu={canDecline ? <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`More actions for ${inv.job_title}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem className="text-destructive" onSelect={() => setDeclining(inv)}>Decline invite</DropdownMenuItem></DropdownMenuContent></DropdownMenu> : null}>
                {inv.message ? <blockquote className="mt-3 whitespace-pre-line rounded-lg border-l-2 border-primary/40 bg-background px-3 py-2 text-sm italic text-foreground">“{inv.message}”</blockquote> : null}
              </CandidateJobCard>
            );
          })}
        </div>
      )}
      <AlertDialog open={!!declining} onOpenChange={open => { if (!open && !decline.isPending) setDeclining(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Decline this invite?</AlertDialogTitle><AlertDialogDescription>You won't be accepting the invitation for {declining?.job_title}.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel className="min-h-11" disabled={decline.isPending}>Keep invite</AlertDialogCancel><Button variant="destructive" className="min-h-11" loading={decline.isPending} onClick={() => declining && decline.mutate(declining.id)}>Decline</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </PageContainer>
  );
}
