import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { RecommendedJobs } from "@/components/jobsanytime/RecommendedJobs";
import { seekerDashboardQuery } from "@/lib/db/dashboards";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/candidate/matches")({
  head: () => pageHead("Jobs for you", "Recommended jobs for your job search. AI match scores are coming soon."),
  loader: ({ context }) => context.queryClient.ensureQueryData(seekerDashboardQuery(context.session.userId)),
  component: MatchesPage,
});
function MatchesPage() {
  const { session } = Route.useRouteContext();
  return <div className="mx-auto max-w-5xl space-y-6"><PageHeader title="Jobs for you" description="AI match scores are coming soon" /><RecommendedJobs userId={session.userId} /></div>;
}
