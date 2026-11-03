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
    <div className="mx-auto max-w-5xl space-y-6">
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
          {matches.map((job) => <MatchJobCard key={job.id} job={job} />)}
        </div>
      )}
    </div>
  );
}

function MatchJobCard({ job }: { job: SeekerJobMatch }) {
  const salary = salaryVisible(job) ? formatSalary(job) : null;
  const place = [job.city, job.state].filter(Boolean).join(", ");
  return (
    <div className="relative min-w-0 rounded-lg border border-border bg-surface p-4 hover:border-primary">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-ink">
          <Link to="/jobs/$slug" params={{ slug: job.slug }} className="after:absolute after:inset-0 hover:underline">{job.title}</Link>
        </h3>
        <div className="flex shrink-0 items-center gap-1.5">
          {job.post_type === "featured" ? <FeaturedBadge /> : null}
          <SaveJobButton jobId={job.id} title={job.title} initialSaved={job.saved} />
        </div>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{job.company}{place ? ` · ${place}` : ""}</p>
      {salary ? <p className="nums mt-1 text-sm font-medium text-ink">{salary}</p> : null}
      {job.tier ? (
        <div className="relative z-10 mt-3 inline-flex">
          <MatchBadge tier={job.tier} reasons={job.reasons} />
        </div>
      ) : null}
      {job.reasons.length ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {job.reasons.slice(0, MAX_REASONS).map((r) => (
            <span key={r} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{r}</span>
          ))}
        </div>
      ) : null}
      <p className="mt-3 text-xs text-muted-foreground">{postedAgo(job.published_at ?? null)}</p>
    </div>
  );
}
