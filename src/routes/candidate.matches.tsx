import { CandidateJobCard } from "@/components/candidate/CandidateJobCard";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Sparkles } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/jobsanytime";
import { FeaturedBadge } from "@/components/jobsanytime/PublicJobCard";
import { MatchBadge } from "@/components/jobsanytime/MatchBadge";
import { SaveJobButton } from "@/components/jobsanytime/SaveJobButton";
import { Button } from "@/components/ui/button";
import { seekerMatchesQuery, type SeekerJobMatch } from "@/lib/matching";
import { formatSalary, postedAgo, salaryVisible } from "@/lib/public-jobs";
import { pageHead } from "@/lib/seo";

const MATCHES_DESCRIPTION = "Jobs picked for you from your profile, work history and the fields you chose.";
const MAX_REASONS = 3;

export const Route = createFileRoute("/candidate/matches")({
  head: () => pageHead("Jobs for you", MATCHES_DESCRIPTION),
  loader: ({ context }) => context.queryClient.ensureQueryData(seekerMatchesQuery(context.session.userId)),
  component: MatchesPage,
});

function MatchesPage() {
  const { session } = Route.useRouteContext();
  const { data: matches } = useSuspenseQuery(seekerMatchesQuery(session.userId));
  const tiers = [["strong", "Strong"], ["good", "Good"], ["potential", "Potential"]] as const;
  const counts = Object.fromEntries(tiers.map(([t]) => [t, matches.filter(m => m.tier === t).length])) as Record<string, number>;
  const [tab, setTab] = useState<string>(() => tiers.find(([t]) => counts[t])?.[0] ?? "strong");
  const untiered = matches.filter(m => !m.tier);
  const shown = untiered.length === matches.length ? matches : matches.filter(m => m.tier === tab);
  const profileEmpty = matches.length > 0 && matches.every((m) => m.tier == null);

  return (
    <PageContainer size="default">
      {/* Aron #11: never say "picked from your profile" while the profile is empty. */}
      <PageHeader title="Jobs for you" description={profileEmpty || !matches.length ? "Newest jobs on JobsAnytime. Complete your profile and we'll pick jobs that fit you." : MATCHES_DESCRIPTION} />

      {profileEmpty ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-sm text-ink">These aren't matched to you yet. Add your resume and the fields you want, and we'll match jobs to you.</p>
          <Button asChild size="sm" variant="outline"><Link to="/candidate/profile">Go to profile</Link></Button>
        </div>
      ) : null}

      {!matches.length ? (
        <EmptyState icon={Sparkles} title="No matches yet" description="New jobs for you will appear here." action={<Button asChild><Link to="/jobs">Browse all jobs</Link></Button>} />
      ) : (
        <>
        {untiered.length !== matches.length ? <div role="tablist" aria-label="Match strength" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{tiers.map(([t, label]) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("-mb-px min-h-11 shrink-0 border-b-2 px-4 text-sm font-medium", tab === t ? "border-primary text-ink" : "border-transparent text-muted-foreground hover:text-ink")}>{label}<span className="nums ml-1.5 rounded-full bg-muted px-1.5 text-xs">{counts[t]}</span></button>)}</div> : null}
        {!shown.length ? <p className="py-8 text-center text-sm text-muted-foreground">No jobs in this group right now.</p> : null}
        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {shown.map((job) => <CandidateJobCard key={job.id} job={job} userId={session.userId} />)}
        </div>
        </>
      )}
    </PageContainer>
  );
}
