import { GetStartedChecklist, useChecklistVisit } from "@/components/jobsanytime/GetStartedChecklist";
import { employerChecklist } from "@/lib/get-started";
import { applicantName as displayName } from "@/lib/applicant-name";
import { ApplicantAvatar } from "@/components/employer/ApplicantAvatar";
import { TimeAgo } from "@/components/ui/time-ago";
import { APPLICATION_STATUS_CLASS, NEXT_STEP } from "@/lib/employer-jobs";
import { cn } from "@/lib/utils";
import { expiringJob } from "@/lib/employer-attention";
import { unreadMessagesQuery } from "@/lib/messaging";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { Slot } from "@radix-ui/react-slot";
import { PageContainer, SectionCard, StatCard } from "@/components/app";
import { creditsQuery } from "@/lib/credits";
import { formatCents } from "@/lib/payments";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { AlertTriangle, Briefcase, CalendarCheck, ChevronRight, Clock, FileText, Megaphone, MessageSquare, Mic, Search, Sparkles, Users, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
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
  const suggestedTotal = new Set(matchCounts.flatMap((q) => (q.data ?? []).map((c) => c.candidate_id))).size;
  const navigate = useNavigate();
  const creditsQ = useQuery(creditsQuery(session.userId));
  const weekAgo = Date.now() - 7 * 86400000;
  const newThisWeek = applicantsQ.data ? applicantsQ.data.filter((a) => Date.parse(a.applied_at) >= weekAgo).length : null;
  const firstName = (session.fullName ?? d.name ?? "").trim().split(/\s+/)[0] ?? "";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const summary = `${d.counts.live} live ${d.counts.live === 1 ? "job" : "jobs"} · ${d.counts.applicants} ${d.counts.applicants === 1 ? "applicant" : "applicants"}`;
  const days = expires ? Math.ceil((Date.parse(expires.expires_at ?? "") - Date.now()) / 86400000) : 0;
  const attention: { key: string; icon: LucideIcon; tone: "warning" | "info"; text: string; count?: number; link: ReactNode }[] = [
    ...(d.counts.applicants_new > 0 ? [{ key: "new", icon: Users, tone: "info" as const, text: "New applicants to review", count: d.counts.applicants_new, link: <Link to="/employer/applicants" search={{ status: "applied" }} /> }] : []),
    ...(waitingCount > 0 ? [{ key: "wait", icon: Clock, tone: "warning" as const, text: `Applicants waiting 7+ days`, count: waitingCount, link: <Link to="/employer/applicants" search={{ waiting: true }} /> }] : []),
    ...(readyCount > 0 && readyQ.data?.[0]?.job_id ? [{ key: "ready", icon: CalendarCheck, tone: "info" as const, text: "Screening results ready", count: readyCount, link: <Link to="/employer/prescreening/$jobId" params={{ jobId: readyQ.data[0].job_id }} search={{ tab: "results" }} /> }] : []),
    ...((unreadQ.data ?? 0) > 0 ? [{ key: "msg", icon: MessageSquare, tone: "info" as const, text: "Unread messages", count: unreadQ.data ?? 0, link: <Link to="/employer/messages" /> }] : []),
    ...(d.counts.needs_changes > 0 ? [{ key: "chg", icon: AlertTriangle, tone: "warning" as const, text: "Jobs need changes", count: d.counts.needs_changes, link: <Link to="/employer/jobs" search={{ tab: "needs_changes" }} /> }] : []),
    ...(expires ? [{ key: "exp", icon: Clock, tone: "warning" as const, text: `A job expires in ${days} ${days === 1 ? "day" : "days"}`, link: <Link to="/employer/jobs" search={{ sort: "expiring" }} /> }] : []),
  ];
  return <PageContainer size="wide" className="space-y-6">
    <PageHeader title={firstName ? `${greeting}, ${firstName}` : greeting} description={summary} action={<Button asChild variant="outline"><Link to="/employer/jobs">View jobs</Link></Button>} />
    <LowCreditBanner userId={session.userId} />
    <GetStartedChecklist userId={session.userId} role="employer" items={employerChecklist({ ...d, companies: d.companies.map(c => c.id === company.id ? { ...c, logo_url: company.logo_url, about: company.about } : c) }, checkedMatches)} />
    <section aria-label="Hiring numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard index={0} label="Live jobs" value={d.counts.live} icon={Briefcase} hint={d.counts.paused ? `${d.counts.paused} paused` : "Taking applications"} onClick={() => void navigate({ to: "/employer/jobs", search: { tab: "live" } })} />
      <StatCard index={1} label="New applicants" value={d.counts.applicants_new} icon={Users} hint={newThisWeek == null ? "To review" : `${newThisWeek} this week`} onClick={() => void navigate({ to: "/employer/applicants", search: { status: "applied" } })} />
      <StatCard index={2} label="Interviews" value={d.counts.interviews} icon={CalendarCheck} hint="At interview stage" onClick={() => void navigate({ to: "/employer/applicants", search: { status: "interview" } })} />
      <StatCard index={3} label="In review" value={d.counts.in_review} icon={FileText} hint="Waiting for approval" onClick={() => void navigate({ to: "/employer/jobs", search: { tab: "in_review" } })} />
    </section>
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="min-w-0 space-y-6 lg:col-span-2">
        <SectionCard title="Needs your attention" bodyClassName="p-0">
          {attention.length ? <ul className="divide-y divide-border">{attention.map((item) => (
            <li key={item.key}>
              <Slot className="flex min-h-12 items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-hover">{cloneLink(item.link, <>
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", item.tone === "warning" ? "bg-warning-bg text-warning-fg" : "bg-info-bg text-info-fg")}><item.icon className="size-4" aria-hidden /></span>
                <span className="min-w-0 flex-1 text-ink">{item.text}</span>
                {item.count != null ? <span className="nums shrink-0 font-semibold text-ink">{item.count}</span> : null}
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </>)}</Slot>
            </li>
          ))}</ul> : <p className="px-4 py-6 text-sm text-muted-foreground">You're all caught up.</p>}
        </SectionCard>
        <SectionCard title="Recent applicants" action={<Button asChild variant="link" className="h-auto px-0"><Link to="/employer/applicants">View all</Link></Button>} bodyClassName="p-0">
          {d.recent_applicants.length ? <ul className="divide-y divide-border">{d.recent_applicants.map((a, i) => {
            const name = displayName(a.candidate_name || a.name); const id = a.application_id ?? a.id; const step = NEXT_STEP[a.status];
            return <li key={id ?? i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_90px_110px_auto]">
              <div className="flex min-w-0 items-center gap-3"><ApplicantAvatar name={a.candidate_name || a.name} seed={a.application_id ?? a.id ?? undefined} className="size-9" /><Link to="/employer/applicants" search={id ? { app: id } : {}} className="truncate font-medium text-ink hover:text-primary" title={name}>{name}</Link></div>
              <p className="hidden min-w-0 truncate text-sm text-muted-foreground md:block" title={a.job_title ?? undefined}>{a.job_title}</p>
              <div className="hidden text-xs text-muted-foreground md:block">{a.applied_at || a.created_at ? <TimeAgo iso={a.applied_at ?? a.created_at ?? ""} /> : null}</div>
              <span title={APPLICATION_STATUS_LABEL[a.status]} className={cn("hidden max-w-full justify-self-start truncate rounded-full px-2 py-0.5 text-xs font-semibold md:inline-block", APPLICATION_STATUS_CLASS[a.status])}>{APPLICATION_STATUS_LABEL[a.status]}</span>
              <Button asChild variant="outline" size="sm"><Link to="/employer/applicants" search={id ? { app: id } : {}}>{step?.label ?? "View"}</Link></Button>
              <p className="col-span-2 truncate text-xs text-muted-foreground md:hidden">{[a.job_title, APPLICATION_STATUS_LABEL[a.status]].filter(Boolean).join(" · ")}</p>
            </li>;
          })}</ul> : <p className="px-4 py-6 text-sm text-muted-foreground">No applicants yet. Applications will appear here when job seekers apply. <Link to="/employer/jobs/new" className="font-medium text-primary hover:underline">Post a job</Link></p>}
        </SectionCard>
      </div>
      <aside className="min-w-0 space-y-6">
        <SectionCard title="Your plan & credits">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">Plan</dt><dd className="truncate font-medium text-ink">{planQ.data ? (planQ.data.plan?.label ?? "No plan") : <span className="inline-block h-4 w-20 animate-pulse rounded bg-muted" />}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">Pack posts left</dt><dd className="nums font-medium text-ink">{planQ.data ? planQ.data.pack_credits : "—"}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">Interview credit</dt><dd className="nums font-medium text-ink">{creditsQ.data ? formatCents(creditsQ.data.balance_cents) : "—"}</dd></div>
          </dl>
          {planLine ? <p className="mt-3 text-xs text-muted-foreground">{planLine}</p> : null}
          <Button asChild variant="outline" size="sm" className="mt-4 w-full"><Link to="/employer/billing">Billing</Link></Button>
        </SectionCard>
        <SectionCard title="Suggested candidates">
          <p className="text-sm text-muted-foreground">{!liveJobs.length ? "Post a live job to see people who match it." : matchesLoading ? <span className="inline-block h-4 w-40 animate-pulse rounded bg-muted" aria-label="Loading suggested candidates" /> : <span className="nums">{suggestedTotal === 1 ? "1 job seeker matches your live jobs" : `${suggestedTotal} job seekers match your live jobs`}</span>}</p>
          <Button asChild variant="outline" size="sm" className="mt-4 w-full"><Link to="/employer/matches"><Sparkles className="size-4" />See matches</Link></Button>
        </SectionCard>
        <SectionCard title="Quick actions" bodyClassName="p-2">
          <ul>{([["/employer/candidates", "Find candidates", Search], ["/employer/recruit", "Recruit", Megaphone], ["/employer/interviews", "Candidate screening", Mic]] as const).map(([to, label, Icon]) => (
            <li key={to}><Link to={to} className="flex min-h-10 items-center gap-3 rounded-lg px-2 text-sm font-medium text-ink transition-colors hover:bg-surface-hover"><Icon className="size-4 text-muted-foreground" aria-hidden /><span className="flex-1">{label}</span><ChevronRight className="size-4 text-muted-foreground" aria-hidden /></Link></li>
          ))}</ul>
        </SectionCard>
      </aside>
    </div>
  </PageContainer>;
}

/** Attention rows: reuse each row's typed Link and give it the row content. */
function cloneLink(link: ReactNode, children: ReactNode) {
  return isValidElement(link) ? cloneElement(link as ReactElement<{ children?: ReactNode }>, { children }) : children;
}
