import { GetStartedChecklist, useChecklistVisit } from "@/components/jobsanytime/GetStartedChecklist";
import { employerChecklist } from "@/lib/get-started";
import { displayName } from "@/lib/display-name";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { Briefcase, Clock, FileText, Users, CalendarCheck, Sparkles } from "lucide-react";
import { PageHeader, StatTile } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { employerDashboardQuery } from "@/lib/db/dashboards";
import { jobMatchesQuery } from "@/lib/matching";
import { EMPLOYER_STATUS_LABEL as APPLICATION_STATUS_LABEL } from "@/lib/employer-jobs";
import { pageHead } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { listEmployerApplicants } from "@/lib/db/applications";
import { isWaiting } from "@/lib/feedback";
export const Route = createFileRoute("/employer/")({
  head: () => pageHead("Employer dashboard", "Your jobs and real applicant activity at a glance."),
  loader: ({ context }) => context.queryClient.ensureQueryData(employerDashboardQuery(context.session.userId)),
  component: EmployerDashboard,
});
function EmployerDashboard() {
  const { session, company } = Route.useRouteContext();
  const { data: d } = useSuspenseQuery(employerDashboardQuery(session.userId));
  const checkedMatches = useChecklistVisit(session.userId);
  const liveJobs = d.jobs.filter((j) => j.status === "active");
  const matchCounts = useQueries({ queries: liveJobs.map((j) => jobMatchesQuery(session.userId, j.id)) });
  const matchesLoading = matchCounts.some((q) => q.isLoading);
  const applicantsQ = useQuery({ queryKey: ["employer", "applicants", session.userId, "all"], queryFn: () => listEmployerApplicants() });
  const waitingCount = (applicantsQ.data ?? []).filter((a) => isWaiting(a)).length;
  const suggestedTotal = new Set(matchCounts.flatMap((q) => (q.data ?? []).map((c) => c.candidate_id))).size;
  return <div className="mx-auto max-w-6xl space-y-8"><PageHeader title={d.name?.trim() ? `Welcome back, ${d.name.trim()}` : "Welcome back"} description="Hiring overview" />
    <GetStartedChecklist userId={session.userId} role="employer" items={employerChecklist({ ...d, companies: d.companies.map(c => c.id === company.id ? { ...c, logo_url: company.logo_url, about: company.about } : c) }, checkedMatches)} />
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-5"><StatTile label="Live jobs" value={d.counts.live} icon={Briefcase} /><StatTile label="In review" value={d.counts.in_review} icon={Clock} /><StatTile label="Applications" value={d.counts.applicants} icon={FileText} /><StatTile label="New applicants" value={d.counts.applicants_new} icon={Users} /><StatTile label="Interviews" value={d.counts.interviews} icon={CalendarCheck} /></section>
    {waitingCount ? (
      <Link to="/employer/applicants" search={{ waiting: true }} className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-medium text-ink hover:bg-warning/15">
        <Clock className="size-4" aria-hidden /><span className="nums">{waitingCount === 1 ? "1 applicant waiting for your answer" : `${waitingCount} applicants waiting for your answer`}</span>
      </Link>
    ) : null}
    {liveJobs.length ? (
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-ink"><Sparkles className="size-4 text-primary" />Suggested candidates</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {matchesLoading ? <span className="inline-block h-4 w-40 animate-pulse rounded bg-muted" aria-label="Loading suggested candidates" /> : <span className="nums">{suggestedTotal === 1 ? "1 job seeker matches your live jobs" : `${suggestedTotal} job seekers match your live jobs`}</span>}
          </p>
        </div>
        <Button asChild variant="outline"><Link to="/employer/matches">Suggested candidates</Link></Button>
      </section>
    ) : null}
    <div className="flex flex-wrap gap-4 text-sm text-muted-foreground"><span>{d.counts.drafts} drafts</span><span>{d.counts.needs_changes} need changes</span><span>{d.counts.paused} paused</span><span>{d.counts.closed} closed</span><span>Paid total: {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(d.paid_total_cents / 100)}</span></div>
    <section><div className="flex items-center justify-between"><h2 className="text-xl font-semibold text-ink">Recent applicants</h2><Button asChild variant="link"><Link to="/employer/applicants">View all</Link></Button></div>{d.recent_applicants.length ? <ul className="divide-y divide-border">{d.recent_applicants.map((a, i) => <li key={a.application_id ?? a.id ?? i} className="flex items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="truncate font-semibold text-ink">{displayName(a.candidate_name ?? a.name)}</p><p className="truncate text-sm text-muted-foreground">{a.job_title}</p></div><span className="text-sm text-muted-foreground">{APPLICATION_STATUS_LABEL[a.status]}</span></li>)}</ul> : <p className="py-6 text-sm text-muted-foreground">No applicants yet. Applications will appear here when job seekers apply. <Link to="/employer/jobs/new" className="text-primary">Post a job</Link></p>}</section>
    <Button asChild variant="outline"><Link to="/employer/jobs">Your jobs</Link></Button>
  </div>;
}
