import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bookmark, CalendarCheck, Send, CheckCircle, Bell } from "lucide-react";
import { StatTile, PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { TimeAgo } from "@/components/ui/time-ago";
import { RecommendedJobs } from "@/components/jobsanytime/RecommendedJobs";
import { seekerDashboardQuery } from "@/lib/db/dashboards";
import { APPLICATION_STATUS_LABEL } from "@/lib/employer-jobs";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/candidate/")({
  head: () => pageHead("Your dashboard", "Your jobs, applications, saved jobs and email alerts."),
  loader: ({ context }) => context.queryClient.ensureQueryData(seekerDashboardQuery(context.session.userId)),
  component: CandidateDashboard,
});
function CandidateDashboard() {
  const { session } = Route.useRouteContext();
  const { data: d } = useSuspenseQuery(seekerDashboardQuery(session.userId));
  return <div className="mx-auto max-w-5xl space-y-8">
    <PageHeader title={d.name?.trim() ? `Welcome back, ${d.name.trim()}` : "Welcome back"} />
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <StatTile label="Applications" value={d.counts.applications} icon={Send} />
      <StatTile label="Interviews" value={d.counts.interviews} icon={CalendarCheck} />
      <StatTile label="Hired" value={d.counts.hired} icon={CheckCircle} />
      <StatTile label="Saved jobs" value={d.counts.saved} icon={Bookmark} />
      <StatTile label="Email alerts" value={d.counts.alerts} icon={Bell} />
    </section>
    <section className="space-y-4"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-semibold text-ink">Jobs for you</h2><Button asChild variant="link"><Link to="/candidate/matches">View all</Link></Button></div><p className="text-sm text-muted-foreground">AI match scores are coming soon</p><RecommendedJobs userId={session.userId} limit={4} /></section>
    <section className="space-y-3 border-y border-border py-5"><div className="flex justify-between gap-3"><h2 className="font-semibold text-ink">Profile completeness</h2><span className="nums text-primary">{d.profile.complete_pct}%</span></div><Progress value={d.profile.complete_pct} /><Button asChild variant="outline"><Link to="/candidate/profile">Update profile</Link></Button></section>
    <section><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-semibold text-ink">Recent applications</h2><Button asChild variant="link"><Link to="/candidate/applications">View all</Link></Button></div>{d.recent_applications.length ? <ul className="divide-y divide-border">{d.recent_applications.map((a) => <li key={a.id} className="flex items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="truncate font-semibold text-ink">{a.job_title}</p><p className="text-sm text-muted-foreground">{a.company} · <TimeAgo iso={a.applied_at} /></p></div><span className="text-sm text-muted-foreground">{APPLICATION_STATUS_LABEL[a.status]}</span></li>)}</ul> : <p className="py-6 text-sm text-muted-foreground">No applications yet. <Link to="/jobs" className="text-primary">Browse jobs</Link></p>}</section>
    <p className="text-sm text-muted-foreground">WhatsApp alerts coming soon</p>
  </div>;
}
