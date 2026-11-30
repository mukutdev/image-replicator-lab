import { ContactAllowanceBanner } from "@/components/employer/ContactAllowanceBanner";
import { usePricing } from "@/config/plans";
import { useEffect } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueries, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Plus, Sparkles, Star } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { Button } from "@/components/ui/button";
import { employerDashboardQuery, employerJobsForPage } from "@/lib/db/dashboards";
import { jobMatchesQuery } from "@/lib/matching";
import { pageHead } from "@/lib/seo";
import { employerJobState } from "@/lib/job-status";

export const Route = createFileRoute("/employer/matches")({
  head: () => pageHead("Matches", "Job seekers whose experience fits your live jobs."),
  loader: ({ context }) => context.queryClient.ensureQueryData(employerDashboardQuery(context.session.userId)),
  component: EmployerMatches,
});

function PostTypeBadge({ postType }: { postType: string }) {
  const pricing = usePricing();
  if (postType === "featured") {
    return <span className="inline-flex items-center gap-1 rounded-full bg-featured/15 px-2 py-0.5 text-[11px] font-semibold text-ink"><Star className="size-3 fill-featured text-featured" />{pricing.posts.featured.name}</span>;
  }
  return <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{postType === "standard" ? pricing.posts.standard.name : postType === "plan" ? "Plan" : "Free"}</span>;
}

function EmployerMatches() {
  const { session, company } = Route.useRouteContext();
  const { data: d } = useSuspenseQuery(employerDashboardQuery(session.userId));
  useEffect(() => { try { localStorage.setItem(`ja:checklist:matches:${session.userId}`, "true"); } catch { /* Storage is optional. */ } }, [session.userId]);
  // Same key as Your jobs → Live tab, page 1: shared cache, full rows (city, post type).
  const liveQ = useQuery({
    queryKey: ["employer", "jobs", "manage", session.userId, company.id, 1, "Live"],
    queryFn: () => employerJobsForPage(d, 1, "Live", company.id),
  });
  const liveJobs = (liveQ.data?.rows ?? []).filter((j) => employerJobState(j) === "live");
  const counts = useQueries({ queries: liveJobs.map((j) => jobMatchesQuery(session.userId, j.id)) });
  const rows = liveJobs
    .map((job, i) => ({ job, count: counts[i]?.data?.length, loading: counts[i]?.isLoading ?? true }))
    .sort((a, b) => (b.count ?? -1) - (a.count ?? -1));

  return (
    <PageContainer size="default">
      <PageHeader title="Matches" description="Job seekers whose experience fits your live jobs." />
      <ContactAllowanceBanner userId={session.userId} />

      {liveQ.isLoading ? (
        <TableSkeleton rows={3} />
      ) : liveQ.isError ? <div role="alert" className="text-sm text-destructive">Your jobs couldn't be loaded. <Button variant="outline" onClick={() => void liveQ.refetch()}>Try again</Button></div> : !liveJobs.length ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
          <Sparkles className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <p className="mt-2 font-semibold text-ink">{d.jobs.length ? "Resume or post a job to see matches" : "Suggestions appear once you have a live job."}</p>
          <Button asChild className="mt-4"><Link to="/employer/jobs/new"><Plus className="size-4" />Post a job</Link></Button>
        </div>
      ) : (
        <ul data-tour="matches-jobs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {rows.map(({ job, count, loading }) => (
            <li key={job.id} className="flex flex-col rounded-xl border border-border bg-surface p-5">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                {job.title}
                <PostTypeBadge postType={job.post_type} />
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{job.city}, {job.state}</p>
              <p className="mt-3 text-sm text-muted-foreground">
                {loading ? (
                  <span className="inline-block h-4 w-32 animate-pulse rounded bg-muted" aria-label="Loading match count" />
                ) : (
                  <span className="nums">{count ?? 0} suggested candidate{count === 1 ? "" : "s"}</span>
                )}
              </p>
              <Button data-tour="matches-open" asChild variant="outline" size="sm" className="mt-4 self-start">
                <Link to="/employer/applicants" search={{ job: job.id, view: "suggested" }}>See matches</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-sm">
        <Link to="/employer/candidates" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
          Search candidates<ArrowRight className="size-4" />
        </Link>
      </p>
    </PageContainer>
  );
}
