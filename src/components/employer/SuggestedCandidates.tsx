import { CandidateAvatars } from "@/components/jobsanytime/CandidateAvatar";
import { getMyCompany } from "@/lib/db/companies";
import { ContactAllowanceBanner } from "./ContactAllowanceBanner";
import { canContactPerson, contactAllowanceQuery, contactedCandidatesQuery } from "@/lib/package-access";
import { usePricing } from "@/config/plans";
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { MatchCandidateCard } from "@/components/jobsanytime/MatchCandidateCard";
import { InviteDialog } from "@/components/employer/InviteDialog";
import { CandidateDetailSheet } from "@/components/employer/CandidateDetailSheet";
import { candidateCardExtrasQuery, extrasByCandidate, jobMatchesQuery, type MatchedCandidate } from "@/lib/matching";
import { employerDashboardQuery } from "@/lib/db/dashboards";
import { startConversation } from "@/lib/messaging";

/**
 * "Suggested candidates" for one employer job. Only live jobs get matches;
 * match allowances are determined by the server.
 */
export function SuggestedCandidates({ jobId, userId, jobStatus, postType }: { jobId: string; userId: string; jobStatus: string; postType: string }) {
  const [inviting, setInviting] = useState<MatchedCandidate | null>(null);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());
  const [viewingId, setViewingId] = useState<string | null>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ ...jobMatchesQuery(userId, jobId), enabled: jobStatus === "active" });
  const allowance = useQuery(contactAllowanceQuery(userId));
  const pricing = usePricing();
  const rows = q.data ?? [];
  const extrasQ = useQuery(candidateCardExtrasQuery(userId, rows.map((r) => r.candidate_id)));
  const extras = extrasByCandidate(extrasQ.data);
  const dash = useQuery(employerDashboardQuery(userId));
  const company = useQuery({ queryKey: ["employer", "my-company", userId], queryFn: getMyCompany });
  const contacted = useQuery(contactedCandidatesQuery(userId, company.data?.id ?? ""));
  const hasLivePaidPost = (dash.data?.jobs ?? []).some((j) => j.status === "active" && j.post_type !== "free");

  const message = useMutation({
    mutationFn: (candidateId: string) => startConversation(candidateId, jobId),
    onSuccess: (id) => { void qc.invalidateQueries({ queryKey: ["employer", "contact-allowance", userId] }); void qc.invalidateQueries({ queryKey: ["employer", "contacted-candidates", userId] }); void navigate({ to: "/employer/messages", search: { c: id } }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "That didn't go through. Check your connection and try again."),
  });

  if (jobStatus !== "active") {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
        <UsersRound className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <p className="mt-2 font-semibold text-ink">Suggestions appear once your job is live.</p>
      </div>
    );
  }

  if (q.isLoading) return <TableSkeleton rows={3} />;
  if (q.isError) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        {q.error instanceof Error ? q.error.message : "That didn't go through. Check your connection and try again."}
        <Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>Try again</Button>
      </div>
    );
  }

  const isInvited = (c: MatchedCandidate) => c.invited || invitedIds.has(c.candidate_id);
  const canMessage = (c: MatchedCandidate) => canContactPerson(allowance.data, c, invitedIds.has(c.candidate_id) || contacted.data?.has(c.candidate_id));

  return (
    <CandidateAvatars ids={rows.map(c => c.candidate_id)}>
    <div className="space-y-3">
      <ContactAllowanceBanner userId={userId} />
      {contacted.error ? <p role="alert" className="text-sm text-destructive">{contacted.error.message}</p> : null}
      <p className="text-xs text-muted-foreground">Matches are based on work history, skills, location and the fields the job seeker chose.</p>
      {!rows.length ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
          <UsersRound className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <p className="mt-2 font-semibold text-ink">No strong matches yet.</p>
          <p className="mt-1 text-sm text-muted-foreground">We'll keep looking as new job seekers join.</p>
        </div>
      ) : (
        rows.map((c) => (
          <MatchCandidateCard
            key={c.candidate_id}
            candidate={c}
            showTier
            extras={extras.get(c.candidate_id)}
            onView={() => setViewingId(c.candidate_id)}
            action={
              c.applied ? (
                <>
                  <span className="rounded-full bg-match-strong px-2.5 py-0.5 text-xs font-semibold text-match-strong-foreground">Applied</span>
                  <Button asChild variant="link" size="sm" className="px-0">
                    <Link to="/employer/applicants" search={{ job: jobId }}>View applicant</Link>
                  </Button>
                </>
              ) : isInvited(c) ? (
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">Invited ✓</span>
              ) : (
                <Button size="sm" variant="outline" disabled={!canMessage(c)} onClick={() => setInviting(c)}>Invite to apply</Button>
              )
            }
            extraAction={
              <Button size="sm" variant="ghost" disabled={message.isPending || !canMessage(c)} onClick={() => message.mutate(c.candidate_id)}>Message</Button>
            }
          />
        ))
      )}

      {postType === "free" && rows.length === 5 ? (
        <p className="rounded-lg border border-border bg-background p-3 text-sm text-muted-foreground">
          Choose {pricing.posts.standard.name} or {pricing.posts.featured.name} to see more matches.
        </p>
      ) : null}

      <InviteDialog
        candidate={inviting}
        jobId={jobId}
        open={!!inviting}
        onClose={() => setInviting(null)}
        onInvited={(candidateId) => setInvitedIds((prev) => new Set([...prev, candidateId]))}
      />
      <CandidateDetailSheet
        userId={userId}
        candidates={rows}
        currentId={viewingId}
        onSelect={setViewingId}
        onClose={() => setViewingId(null)}
        extras={extras}
        showFindMore={!hasLivePaidPost}
        action={(c) =>
          c.applied ? (
            <Button asChild variant="link" size="sm" className="px-0">
              <Link to="/employer/applicants" search={{ job: jobId }}>View applicant</Link>
            </Button>
          ) : isInvited(c) ? (
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">Invited ✓</span>
          ) : (
            <Button size="sm" variant="outline" disabled={!canMessage(c)} onClick={() => setInviting(c)}>Invite to apply</Button>
          )
        }
        extraAction={(c) => (
          <Button size="sm" variant="ghost" disabled={message.isPending || !canMessage(c)} onClick={() => message.mutate(c.candidate_id)}>Message</Button>
        )}
      />
    </div>
    </CandidateAvatars>
  );
}
