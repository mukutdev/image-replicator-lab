import { CandidateJobCard } from "@/components/candidate/CandidateJobCard";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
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
  const profileEmpty = matches.length > 0 && matches.every((m) => m.tier == null);

  return (
    <PageContainer size="default">
      <PageHeader title="Jobs for you" description={MATCHES_DESCRIPTION} />

      {profileEmpty ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-sm text-ink">Add your resume to get better matches.</p>
          <Button asChild size="sm" variant="outline"><Link to="/candidate/profile">Go to profile</Link></Button>
        </div>
      ) : null}

      {!matches.length ? (
        <EmptyState icon={Sparkles} title="No matches yet" description="New jobs for you will appear here." action={<Button asChild><Link to="/jobs">Browse all jobs</Link></Button>} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {matches.map((job) => <CandidateJobCard key={job.id} job={job} userId={session.userId} />)}
        </div>
      )}
    </PageContainer>
  );
}
