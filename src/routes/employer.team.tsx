import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog, fmtDate } from "@/components/admin/AdminKit";
import { ListState } from "@/components/admin/LiveAdmin";
import { cancelTeamInvite, inviteTeamMember, removeTeamMember, sendTeamInviteEmail, teamQuery, type TeamMember } from "@/lib/team";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/team")({
  head: () => pageHead("Team", "Invite your colleagues to your JobsAnytime hiring account."),
  component: TeamPage,
});

function TeamPage() {
  const { session } = Route.useRouteContext();
  const qc = useQueryClient();
  const q = useQuery(teamQuery(session.userId));
  const refresh = () => void qc.invalidateQueries({ queryKey: teamQuery(session.userId).queryKey });
  const [email, setEmail] = useState("");
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const isOwner = q.data?.my_role === "owner";

  const invite = useMutation({
    mutationFn: () => inviteTeamMember(email),
    onSuccess: (r) => { if (r.emailed) toast.success(`Invite sent to ${email.trim()}`); else toast.warning(r.message ?? "Invite saved"); setEmail(""); refresh(); },
    onError: (e) => toast.error((e as Error).message),
  });
  const resend = useMutation({
    mutationFn: (id: string) => sendTeamInviteEmail(id),
    onSuccess: (r) => { if (r.emailed) toast.success("Invite sent again"); else toast.error(r.message ?? "Couldn't send"); },
  });
  const cancel = useMutation({
    mutationFn: (id: string) => cancelTeamInvite(id),
    onSuccess: () => { toast.success("Invite canceled"); refresh(); },
    onError: (e) => toast.error((e as Error).message),
  });
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader title="Team" description="Everyone on your team sees the same jobs, applicants, messages and candidate search, and uses the same credits and plan." />
      <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
      {q.data ? <>
        {isOwner ? (
          <section className="rounded-xl border border-border bg-surface p-5">
            <h2 className="font-semibold text-ink">Invite a team member</h2>
            <p className="mt-1 text-sm text-muted-foreground">They get an email, sign in with that email address and join your account. Team members can post and manage jobs, review applicants, message candidates and run interviews. They can't see billing or change the team.</p>
            <form className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); if (validEmail) invite.mutate(); }}>
              <div className="flex-1 space-y-1.5"><Label htmlFor="team-email">Email</Label><Input id="team-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" /></div>
              <Button type="submit" disabled={!validEmail} loading={invite.isPending} loadingText="Sending…">Send invite</Button>
            </form>
          </section>
        ) : null}

        <section className="overflow-hidden rounded-xl border border-border bg-surface">
          <h2 className="border-b border-border px-4 py-3 font-semibold text-ink">Members</h2>
          <ul className="divide-y divide-border">
            {q.data.members.map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{m.full_name || m.email}{m.user_id === session.userId ? <span className="ml-1 text-sm font-normal text-muted-foreground">(you)</span> : null}</p>
                  <p className="break-all text-xs text-muted-foreground">{m.full_name ? `${m.email} · ` : ""}Joined {fmtDate(m.joined_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-muted px-2 py-1 text-xs font-medium">{m.role === "owner" ? "Owner" : "Team member"}</span>
                  {isOwner && m.role !== "owner" ? <Button variant="outline" size="sm" onClick={() => setRemoving(m)}>Remove</Button> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {isOwner && q.data.invites.length ? (
          <section className="overflow-hidden rounded-xl border border-border bg-surface">
            <h2 className="border-b border-border px-4 py-3 font-semibold text-ink">Waiting to join</h2>
            <ul className="divide-y divide-border">
              {q.data.invites.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0"><p className="break-all font-medium text-ink">{i.email}</p><p className="text-xs text-muted-foreground">Invited {fmtDate(i.created_at)} · valid for 14 days</p></div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={resend.isPending} onClick={() => resend.mutate(i.id)}>Resend</Button>
                    <Button variant="ghost" size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate(i.id)}>Cancel</Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </> : null}

      <ConfirmDialog open={!!removing} onOpenChange={(o) => { if (!o) setRemoving(null); }} destructive
        title={`Remove ${removing?.full_name || removing?.email || "this person"}?`}
        description="They lose access right away. Their jobs and work stay with your company."
        confirmLabel="Remove" loadingText="Removing…"
        onConfirm={async () => {
          if (!removing) return;
          try { await removeTeamMember(removing.user_id); toast.success("Removed from your team"); setRemoving(null); refresh(); }
          catch (e) { toast.error((e as Error).message); throw e; }
        }} />
    </PageContainer>
  );
}
