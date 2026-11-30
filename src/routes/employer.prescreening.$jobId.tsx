import { CrumbSep } from "@/components/app/CrumbSep";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageContainer } from "@/components/app";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PrescreenSetup } from "@/components/employer/PrescreenSetup";
import { PrescreenResults } from "@/components/employer/PrescreenResults";
import { PageHeader } from "@/components/jobsanytime";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { prescreenQuery } from "@/lib/prescreen";
import { employerDashboardQuery } from "@/lib/db/dashboards";
import { pageHead } from "@/lib/seo";
import { ScreeningIntro } from "@/components/employer/ScreeningIntro";
export const Route = createFileRoute("/employer/prescreening/$jobId")({
  head: () => pageHead("Candidate screening", "Ask applicants a few written or voice/video questions and review AI summaries."),
  validateSearch: (s: Record<string, unknown>): { tab?: string; session?: string } => ({
    ...(typeof s["tab"] === "string" ? { tab: s["tab"] } : {}),
    ...(typeof s["session"] === "string" ? { session: s["session"] } : {}),
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(prescreenQuery(context.session.userId, params.jobId)),
  errorComponent: ({ error, reset }) => <div role="alert" className="space-y-3 text-sm text-destructive"><p>{error instanceof Error ? error.message : "Candidate screening couldn't be loaded."}</p><Button variant="outline" onClick={reset}>Try again</Button></div>,
  component: InterviewSetup,
});
function InterviewSetup() {
  const { jobId } = Route.useParams();
  const search = Route.useSearch();
  const { session } = Route.useRouteContext();
  const query = useSuspenseQuery(prescreenQuery(session.userId, jobId));
  const { data: dashboard } = useSuspenseQuery(employerDashboardQuery(session.userId));
  const job = dashboard.jobs.find(j => j.id === jobId);
  const applicants = useQuery({ queryKey: ["employer", "prescreen-applicant-count", session.userId, jobId], enabled: !job,
    queryFn: async () => { const result = await supabase.from("applications").select("id", { count: "exact", head: true }).eq("job_id", jobId); if (result.error) throw new Error(result.error.message); return result.count ?? 0; },
  });
  return <PageContainer size="default"><nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><Link to="/employer/jobs" className="text-primary hover:underline">Your jobs</Link><CrumbSep />{job?.title ? <><span className="max-w-full truncate" title={job.title}>{job.title}</span><CrumbSep /></> : null}<span>Candidate screening</span></nav><PageHeader title="Candidate screening" /><ScreeningIntro userId={session.userId} /><Tabs defaultValue={search.tab === "results" ? "results" : "setup"}><TabsList><TabsTrigger value="setup">Setup</TabsTrigger><TabsTrigger data-tour="screening-results-tab" value="results">Results</TabsTrigger></TabsList><TabsContent value="setup" className="mt-6"><PrescreenSetup key={jobId} initial={query.data} jobId={jobId} hasApplicants={(job?.applicants ?? applicants.data ?? 0) > 0} /></TabsContent><TabsContent value="results"><PrescreenResults jobId={jobId} userId={session.userId} openSessionId={search.session} /></TabsContent></Tabs></PageContainer>;
}
