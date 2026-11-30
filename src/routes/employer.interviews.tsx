import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Mic, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageContainer, PageHeader } from "@/components/app";
import { usePricing } from "@/config/plans";
import { employerJobsPageQuery } from "@/lib/db/employer-jobs-page";
import { screeningRow } from "@/lib/screening-list";
import { friendlyError } from "@/lib/db/errors";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/interviews")({
  head: () => pageHead("Screening", "Candidate screening for your live JobsAnytime jobs."),
  validateSearch: (s: Record<string, unknown>): { job?: string } => typeof s["job"] === "string" ? { job: s["job"] } : {},
  beforeLoad: ({ search }) => {
    if (search.job) throw redirect({ to: "/employer/prescreening/$jobId", params: { jobId: search.job }, replace: true });
  },
  component: ScreeningList,
});

const LIVE = { tab: "live" as const, page: 1, q: "", sort: "newest" as const };

function ScreeningList() {
  const { session } = Route.useRouteContext();
  const pricing = usePricing();
  const q = useQuery(employerJobsPageQuery(session.userId, LIVE));
  const jobs = q.data?.jobs ?? [];
  return (
    <PageContainer size="default">
      <PageHeader title="Screening" description="Turn on candidate screening for a live job, or open its results." />
      {q.isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />)}</div>
      ) : q.isError ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(q.error)}</p>
      ) : !jobs.length ? (
        <EmptyState icon={Mic} title="Post a job to start screening candidates" action={<Button asChild><Link to="/employer/jobs/new"><Plus className="size-4" />Post a job</Link></Button>} />
      ) : (
        <ul data-tour="screening-jobs" className="divide-y divide-border rounded-xl border border-border bg-surface">
          {jobs.map((j) => {
            const r = screeningRow(j, pricing.posts.standard.interviews);
            return (
              <li key={j.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{j.title}</p>
                  <p className="nums text-sm text-muted-foreground">{j.post_type === "free" ? "Screening not included on free posts" : r.usage}</p>
                </div>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", r.on ? "bg-success-bg text-success-fg" : "bg-muted text-muted-foreground")}>{r.status}</span>
                <Button asChild size="sm" variant={r.on ? "default" : "outline"}><Link to="/employer/prescreening/$jobId" params={{ jobId: j.id }}>{r.action}</Link></Button>
              </li>
            );
          })}
        </ul>
      )}
    </PageContainer>
  );
}
