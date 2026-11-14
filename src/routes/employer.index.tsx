import { GetStartedChecklist, useChecklistVisit } from "@/components/jobsanytime/GetStartedChecklist";
import { PageContainer } from "@/components/app";
import { employerChecklist } from "@/lib/get-started";
import { applicantName as displayName } from "@/lib/applicant-name";
import { ApplicantAvatar } from "@/components/employer/ApplicantAvatar";
import { TimeAgo } from "@/components/ui/time-ago";
import { APPLICATION_STATUS_CLASS, NEXT_STEP } from "@/lib/employer-jobs";
import { cn } from "@/lib/utils";
import { expiringJob } from "@/lib/employer-attention";
import { unreadMessagesQuery } from "@/lib/messaging";
import { supabase } from "@/integrations/supabase/client";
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
import { LowCreditBanner } from "@/components/employer/InterviewCreditCard";
import { dashboardPlanLine, employerPlanQuery } from "@/lib/plans";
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
  const unreadQ = useQuery(unreadMessagesQuery(session.userId));
  const planQ = useQuery(employerPlanQuery(session.userId));
  const planLine = planQ.data ? dashboardPlanLine(planQ.data) : "";
  const readyQ = useQuery({ queryKey: ["employer", "screening-ready", session.userId], queryFn: async () => {
    const result = await supabase.from("prescreen_sessions").select("job_id, jobs!inner(company_id, is_demo)").eq("status", "processed").in("jobs.company_id", d.companies.map(c => c.id)).eq("jobs.is_demo", false);
    if (result.error) throw new Error(result.error.message);
    return result.data ?? [];
  } });
  const expires = expiringJob(d.jobs);
  const readyCount = readyQ.data?.length ?? 0;
  const needsAttention = d.counts.applicants_new > 0 || waitingCount > 0 || readyCount > 0 || (unreadQ.data ?? 0) > 0 || d.counts.needs_changes > 0 || !!expires;
  const suggestedTotal = new Set(matchCounts.flatMap((q) => (q.data ?? []).map((c) => c.candidate_id))).size;
  return <PageContainer size="default" className="space-y-8"><PageHeader title={d.name?.trim() ? `Welcome back, ${d.name.trim()}` : "Welcome back"} description="Hiring overview" />
    {planLine ? <p className="-mt-5 text-sm text-muted-foreground"><Link to="/employer/billing" hash="plans" className="hover:text-ink hover:underline">{planLine}</Link></p> : null}
    <LowCreditBanner userId={session.userId} />
    <GetStartedChecklist userId={session.userId} role="employer" items={employerChecklist({ ...d, companies: d.companies.map(c => c.id === company.id ? { ...c, logo_url: company.logo_url, about: company.about } : c) }, checkedMatches)} />
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-5"><StatTile label="Live jobs" value={d.counts.live} icon={Briefcase} /><StatTile label="In review" value={d.counts.in_review} icon={Clock} /><StatTile label="Applications" value={d.counts.applicants} icon={FileText} /><StatTile label="New applicants" value={d.counts.applicants_new} icon={Users} /><StatTile label="Interviews" value={d.counts.interviews} icon={CalendarCheck} /></section>
    {needsAttention ? <section className="rounded-lg border border-warning/30 bg-warning/5 p-4"><h2 className="font-semibold text-ink">Needs your attention</h2><ul className="mt-2 divide-y divide-border">
      {d.counts.applicants_new > 0 ? <li className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="text-sm">{d.counts.applicants_new} new applicants to review</span><Button asChild variant="outline" size="sm"><Link to="/employer/applicants" search={{ status: "applied" }}>Review applicants</Link></Button></li> : null}
      {waitingCount > 0 ? <li className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="text-sm">{waitingCount} applicants waiting 7+ days</span><Button asChild variant="outline" size="sm"><Link to="/employer/applicants" search={{ waiting: true }}>Give an answer</Link></Button></li> : null}
      {readyCount > 0 && readyQ.data?.[0]?.job_id ? <li className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="text-sm">{readyCount} screening results ready</span><Button asChild variant="outline" size="sm"><Link to="/employer/prescreening/$jobId" params={{ jobId: readyQ.data[0].job_id }} search={{ tab: "results" }}>View results</Link></Button></li> : null}
      {(unreadQ.data ?? 0) > 0 ? <li className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="text-sm">{unreadQ.data} unread messages</span><Button asChild variant="outline" size="sm"><Link to="/employer/messages">Read messages</Link></Button></li> : null}
      {d.counts.needs_changes > 0 ? <li className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="text-sm">A job needs changes</span><Button asChild variant="outline" size="sm"><Link to="/employer/jobs" search={{ tab: "needs_changes" }}>Review changes</Link></Button></li> : null}
      {expires ? <li className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="text-sm">A job expires in {Math.ceil((Date.parse(expires.expires_at ?? "") - Date.now()) / 86400000)} days</span><Button asChild variant="outline" size="sm"><Link to="/employer/jobs" search={{ sort: "expiring" }}>View job</Link></Button></li> : null}
    </ul></section> : null}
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
    <nav aria-label="Job and billing shortcuts" className="flex flex-wrap gap-x-4 gap-y-2 text-sm"><Link to="/employer/jobs" search={{ tab: "drafts" }} className="text-primary hover:underline">{d.counts.drafts} drafts</Link><Link to="/employer/jobs" search={{ tab: "needs_changes" }} className="text-primary hover:underline">{d.counts.needs_changes} need changes</Link><Link to="/employer/jobs" search={{ tab: "live" }} className="text-primary hover:underline">{d.counts.paused} paused</Link><Link to="/employer/jobs" search={{ tab: "closed" }} className="text-primary hover:underline">{d.counts.closed} closed</Link><Link to="/employer/billing" className="text-primary hover:underline">Paid total: {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(d.paid_total_cents / 100)}</Link></nav>
    <section><div className="flex items-center justify-between"><h2 className="text-xl font-semibold text-ink">Recent applicants</h2><Button asChild variant="link"><Link to="/employer/applicants">View all</Link></Button></div>{d.recent_applicants.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-surface">{d.recent_applicants.map((a, i) => {
      const name = displayName(a.candidate_name || a.name); const id = a.application_id ?? a.id; const step = NEXT_STEP[a.status];
      return <li key={id ?? i} className="grid gap-3 p-4 lg:grid-cols-[35%_30%_10%_10%_15%] lg:gap-0 lg:px-3"><div className="flex min-w-0 items-center gap-3 pr-2"><ApplicantAvatar name={a.candidate_name || a.name} /><Link to="/employer/applicants" search={id ? { app: id } : {}} className="truncate font-semibold text-ink hover:text-primary" title={name}>{name}</Link></div><p className="min-w-0 self-center truncate pr-2 text-sm text-muted-foreground" title={a.job_title ?? undefined}>{a.job_title}</p><div className="min-w-0 self-center truncate text-xs text-muted-foreground">{a.applied_at || a.created_at ? <TimeAgo iso={a.applied_at ?? a.created_at ?? ""} /> : null}</div><div className="min-w-0 self-center pr-1"><span title={APPLICATION_STATUS_LABEL[a.status]} className={cn("inline-block max-w-full truncate rounded-full px-2 py-0.5 text-xs font-semibold", APPLICATION_STATUS_CLASS[a.status])}>{APPLICATION_STATUS_LABEL[a.status]}</span></div><Button asChild variant="outline" size="sm" className="min-h-11 min-w-0 px-1 text-xs"><Link to="/employer/applicants" search={id ? { app: id } : {}}><span className="truncate">{step?.label ?? "View applicant"}</span></Link></Button></li>;
    })}</ul> : <p className="py-6 text-sm text-muted-foreground">No applicants yet. Applications will appear here when job seekers apply. <Link to="/employer/jobs/new" className="text-primary">Post a job</Link></p>}</section>
    <Button asChild variant="outline"><Link to="/employer/jobs">Your jobs</Link></Button>
  </PageContainer>;
}
