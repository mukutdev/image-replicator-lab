import { createFileRoute, Link } from "@tanstack/react-router";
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
export const Route = createFileRoute("/employer/prescreening/$jobId")({
  head: () => pageHead("Interview questions", "Set up written questions or a voice and video interview for your job applicants."),
  validateSearch: (s: Record<string, unknown>): { tab?: string; session?: string } => ({
    ...(typeof s["tab"] === "string" ? { tab: s["tab"] } : {}),
    ...(typeof s["session"] === "string" ? { session: s["session"] } : {}),
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(prescreenQuery(context.session.userId, params.jobId)),
  errorComponent: ({ error, reset }) => <div role="alert" className="space-y-3 text-sm text-destructive"><p>{error instanceof Error ? error.message : "Interview questions couldn't be loaded."}</p><Button variant="outline" onClick={reset}>Try again</Button></div>,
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
  return <div className="mx-auto max-w-5xl space-y-6"><PageHeader title="Interview questions" description={job?.title ?? ""} /><Button asChild variant="link" className="px-0"><Link to="/employer/jobs">Back to your jobs</Link></Button><Tabs defaultValue={search.tab === "results" ? "results" : "setup"}><TabsList><TabsTrigger value="setup">Setup</TabsTrigger><TabsTrigger value="results">Results</TabsTrigger></TabsList><TabsContent value="setup" className="mt-6"><PrescreenSetup key={jobId} initial={query.data} jobId={jobId} hasApplicants={(job?.applicants ?? applicants.data ?? 0) > 0} /></TabsContent><TabsContent value="results"><PrescreenResults jobId={jobId} userId={session.userId} openSessionId={search.session} /></TabsContent></Tabs></div>;
}
