import { NextSteps } from "@/components/candidate/NextSteps";
import { PageContainer } from "@/components/app";
import { YourProfile } from "@/components/candidate/YourProfile";
import { SHOW_UPCOMING } from "@/config/features";
import { GetStartedChecklist } from "@/components/jobsanytime/GetStartedChecklist";
import { seekerChecklist } from "@/lib/get-started";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Bookmark, CalendarCheck, Send, CheckCircle, Bell, MailOpen } from "lucide-react";
import { myInvitesQuery, newInviteCount } from "@/lib/matching";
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
  const invites = useQuery(myInvitesQuery(session.userId));
  const newInvites = invites.data ? newInviteCount(invites.data) : 0;
  return <PageContainer size="default" className="space-y-8">
    <PageHeader title={d.name?.trim() ? `Welcome back, ${d.name.trim()}` : "Welcome back"} />
    <YourProfile data={d} />
    <NextSteps userId={session.userId} />
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <Link to="/candidate/applications" className="min-w-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><StatTile label="Applications" value={d.counts.applications} icon={Send} /></Link>
      <Link to="/candidate/applications" className="min-w-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><StatTile label="Interviews" value={d.counts.interviews} icon={CalendarCheck} /></Link>
      <Link to="/candidate/applications" className="min-w-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><StatTile label="Hired" value={d.counts.hired} icon={CheckCircle} /></Link>
      <Link to="/candidate/saved" className="min-w-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><StatTile label="Saved jobs" value={d.counts.saved} icon={Bookmark} /></Link>
      <Link to="/candidate/alerts" className="min-w-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><StatTile label="Email alerts" value={d.counts.alerts} icon={Bell} /></Link>
    </section>
    <section className="space-y-4"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-semibold text-ink">Jobs for you</h2><Button asChild variant="link"><Link to="/candidate/matches">View all</Link></Button></div><p className="text-sm text-muted-foreground">Jobs picked for you from your profile, work history and the fields you chose.</p><RecommendedJobs userId={session.userId} limit={4} /></section>

    <section><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-semibold text-ink">Recent applications</h2><Button asChild variant="link"><Link to="/candidate/applications">View all</Link></Button></div>{d.recent_applications.length ? <ul className="divide-y divide-border">{d.recent_applications.map((a) => <li key={a.id} className="flex items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="truncate font-semibold text-ink">{a.job_title}</p><p className="text-sm text-muted-foreground">{a.company} · <TimeAgo iso={a.applied_at} /></p></div><span className="text-sm text-muted-foreground">{a.status === "reviewed" ? "Shortlisted" : a.status === "not_a_fit" ? "Not selected" : APPLICATION_STATUS_LABEL[a.status]}</span></li>)}</ul> : <p className="py-6 text-sm text-muted-foreground">No applications yet. <Link to="/jobs" className="text-primary">Browse jobs</Link></p>}</section>
    {SHOW_UPCOMING ? <p className="text-sm text-muted-foreground">WhatsApp alerts coming soon</p> : null}
  </PageContainer>;
}
