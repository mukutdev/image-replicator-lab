import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PrescreenSetup } from "@/components/employer/PrescreenSetup";
import { PageHeader } from "@/components/jobsanytime";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { prescreenQuery } from "@/lib/prescreen";
import { employerDashboardQuery } from "@/lib/db/dashboards";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/employer/prescreening/$jobId")({
  head: () => pageHead("Interview questions", "Set up written questions or a voice and video interview for your job applicants."),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(prescreenQuery(context.session.userId, params.jobId)),
  errorComponent: ({ error, reset }) => <div role="alert" className="space-y-3 text-sm text-destructive"><p>{error.message}</p><Button variant="outline" onClick={reset}>Try again</Button></div>,
  component: InterviewSetup,
});
function InterviewSetup() {
  const { jobId } = Route.useParams();
  const { session } = Route.useRouteContext();
  const query = useSuspenseQuery(prescreenQuery(session.userId, jobId));
  const { data: dashboard } = useSuspenseQuery(employerDashboardQuery(session.userId));
  const job = dashboard.jobs.find(j => j.id === jobId);
  return <div className="mx-auto max-w-3xl space-y-6"><PageHeader title="Interview questions" description={job?.title} /><Button asChild variant="link" className="px-0"><Link to="/employer/jobs">Back to your jobs</Link></Button><Tabs defaultValue="setup"><TabsList><TabsTrigger value="setup">Setup</TabsTrigger><TabsTrigger value="results">Results</TabsTrigger></TabsList><TabsContent value="setup" className="mt-6"><PrescreenSetup key={`${jobId}:${query.dataUpdatedAt}`} initial={query.data} jobId={jobId} hasApplicants={(job?.applicants ?? 0) > 0} /></TabsContent><TabsContent value="results" className="py-8 text-sm text-muted-foreground">Interview results aren't available yet.</TabsContent></Tabs></div>;
}
