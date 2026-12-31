import { GetStartedChecklist, useChecklistVisit } from "@/components/jobsanytime/GetStartedChecklist";
import { employerChecklist } from "@/lib/get-started";
import { applicantName as displayName } from "@/lib/applicant-name";
import { ApplicantAvatar } from "@/components/employer/ApplicantAvatar";
import { TimeAgo } from "@/components/ui/time-ago";
import { APPLICATION_STATUS_CLASS, NEXT_STEP } from "@/lib/employer-jobs";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { Slot } from "@radix-ui/react-slot";
import { PageContainer, SectionCard, StatCard } from "@/components/app";
import { creditsQuery } from "@/lib/credits";
import { trialQuery } from "@/lib/recruiter-trial";
import { formatCents } from "@/lib/payments";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { employerAttentionQuery, markSeen, seenIdsQuery, unseen } from "@/lib/employer-seen";
import { AlertTriangle, Briefcase, CalendarCheck, Check, CreditCard, ChevronRight, Clock, FileText, Megaphone, MessageSquare, Mic, Search, Sparkles, Users, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { employerDashboardQuery } from "@/lib/db/dashboards";
import { matchSummaryQuery } from "@/lib/matching";
import { unreadMessagesQuery } from "@/lib/messaging";
import { referralSettingsQuery } from "@/lib/referrals";
import { EMPLOYER_STATUS_LABEL as APPLICATION_STATUS_LABEL } from "@/lib/employer-jobs";
import { pageHead } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { listEmployerApplicants } from "@/lib/db/applications";
import { LowCreditBanner } from "@/components/employer/InterviewCreditCard";
import { dashboardPlanLine, employerPlanQuery } from "@/lib/plans";
import { TrialBanner } from "@/components/employer/TrialBanner";
import { employerJobState } from "@/lib/job-status";
export const Route = createFileRoute("/employer/")({
  head: () => pageHead("Employer dashboard", "Your jobs and real applicant activity at a glance."),
  loader: ({ context }) => {
    const { queryClient: qc, session } = context;
    const id = session.userId;
    // One parallel round; only the dashboard summary blocks, every other card fills in with its own skeleton.
    void qc.prefetchQuery(employerAttentionQuery(id));
    void qc.prefetchQuery(employerPlanQuery(id));
    void qc.prefetchQuery(creditsQuery(id));
    void qc.prefetchQuery(matchSummaryQuery(id));
    void qc.prefetchQuery(unreadMessagesQuery(id));
    void qc.prefetchQuery(referralSettingsQuery());
    return qc.ensureQueryData(employerDashboardQuery(id));
  },
  component: EmployerDashboard,
});
function EmployerDashboard() {
  const { session, company } = Route.useRouteContext();
  const { data: d } = useSuspenseQuery(employerDashboardQuery(session.userId));
  const checkedMatches = useChecklistVisit(session.userId);
  const liveJobs = d.jobs.filter((j) => employerJobState(j) === "live");
  const matchSummary = useQuery({ ...matchSummaryQuery(session.userId), enabled: liveJobs.length > 0 });
  const matchesLoading = matchSummary.isLoading;
  const planQ = useQuery(employerPlanQuery(session.userId));
  const planLine = planQ.data ? dashboardPlanLine(planQ.data) : "";
  const loadReady = async () => {
    const result = await supabase.from("prescreen_sessions").select("id, job_id, jobs!inner(company_id, is_demo)").eq("status", "processed").in("jobs.company_id", d.companies.map(c => c.id)).eq("jobs.is_demo", false);
    if (result.error) throw new Error(result.error.message);
    return result.data ?? [];
  };
  const suggestedTotal = matchSummary.data?.total_distinct ?? 0;
  const navigate = useNavigate();
  const creditsQ = useQuery(creditsQuery(session.userId));
  const newThisWeek = d.counts.applicants_week;
  const rawFirst = (session.fullName ?? d.name ?? "").trim().split(/\s+/)[0] ?? "";
  // Aron #49: "Good morning, aron" → "Aron".
  const firstName = rawFirst ? rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1) : "";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const summary = `${d.counts.live} live ${d.counts.live === 1 ? "job" : "jobs"} · ${d.counts.applicants} ${d.counts.applicants === 1 ? "applicant" : "applicants"}`;
  const attQ = useQuery(employerAttentionQuery(session.userId));
  const qc = useQueryClient();
  // Only needed for the "Screening results ready" link, and only when there are any.
  const readyQ = useQuery({ queryKey: ["employer", "screening-ready", session.userId], queryFn: loadReady, enabled: (attQ.data?.screenings_ready ?? 0) > 0 });
  const markAll = useMutation({
    // Applicants, ready screenings and seen ids load only when the button is clicked.
    mutationFn: async () => {
      const [applicants, ready, seenApps, seenScreens] = await Promise.all([
        listEmployerApplicants(), loadReady(),
        qc.fetchQuery(seenIdsQuery(session.userId, "application")), qc.fetchQuery(seenIdsQuery(session.userId, "screening")),
      ]);
      const apps = unseen(applicants.filter((a) => a.status === "applied"), (a) => a.application_id, new Set(seenApps)).map((a) => a.application_id);
      const screens = unseen(ready, (r) => r.id, new Set(seenScreens)).map((r) => r.id);
      await Promise.all([markSeen("application", apps), markSeen("screening", screens)]);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["employer"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Please try again."),
  });
  const att = attQ.data;
  // Aron #41: "all caught up" must not show while the free trial has ended and there is no plan.
  const trialQ = useQuery(trialQuery(session.userId));
  const trialEnded = !!trialQ.data?.started && !trialQ.data.active && !planQ.data?.plan;
  const firstReadyJob = readyQ.data?.[0]?.job_id;
  const attention: { key: string; icon: LucideIcon; tone: "warning" | "info"; text: string; count: number; link: ReactNode }[] = att ? [
    { key: "new", icon: Users, tone: "info" as const, text: "New applicants you haven't opened", count: att.new_applicants, link: <Link to="/employer/applicants" search={{ status: "applied" }} /> },
    { key: "ready", icon: CalendarCheck, tone: "info" as const, text: "Screening results ready", count: att.screenings_ready, link: firstReadyJob ? <Link to="/employer/prescreening/$jobId" params={{ jobId: firstReadyJob }} search={{ tab: "results" }} /> : <Link to="/employer/interviews" /> },
    { key: "wait", icon: Clock, tone: "warning" as const, text: "Not reviewed for 7+ days", count: att.waiting_7_days, link: <Link to="/employer/applicants" search={{ waiting: true }} /> },
    { key: "msg", icon: MessageSquare, tone: "info" as const, text: "Unread messages", count: att.unread_messages, link: <Link to="/employer/messages" /> },
    { key: "chg", icon: AlertTriangle, tone: "warning" as const, text: "Closed jobs need changes", count: att.jobs_need_changes, link: <Link to="/employer/jobs" search={{ tab: "closed" }} /> },
    { key: "pay", icon: CreditCard, tone: "warning" as const, text: "Drafts waiting for payment", count: att.drafts_waiting_payment, link: <Link to="/employer/jobs" search={{ tab: "drafts" }} /> },
    // Not "seen"-based: it clears once the job is renewed or closed.
    { key: "exp", icon: CalendarCheck, tone: "warning" as const, text: att.jobs_expiring_soon === 1 ? "Job ends in the next 3 days" : "Jobs end in the next 3 days", count: att.jobs_expiring_soon, link: <Link to="/employer/jobs" search={{ tab: "live", sort: "expiring" }} /> },
    // Item 2: ATS job closed / close match to confirm / applicants waiting for an open ATS job.
    { key: "ats", icon: AlertTriangle, tone: "warning" as const, text: att.ats_needs_link === 1 ? "A job needs attention in your ATS link" : "Jobs need attention in your ATS links", count: att.ats_needs_link, link: <Link to="/employer/settings" /> },
    { key: "trial", icon: CreditCard, tone: "warning" as const, text: "Your free trial has ended — choose a plan to keep posting", count: trialEnded ? 1 : 0, link: <Link to="/employer/billing" hash="plans" /> },
  ].filter((item) => item.count > 0) : [];
  const canMarkAll = !!att && att.new_applicants + att.screenings_ready > 0;
  return <PageContainer size="wide" className="space-y-6">
    <PageHeader title={firstName ? `${greeting}, ${firstName}` : greeting} description={summary} action={<Button asChild variant="outline"><Link to="/employer/jobs">View jobs</Link></Button>} />
    <TrialBanner userId={session.userId} />
    <LowCreditBanner userId={session.userId} />
    <GetStartedChecklist userId={session.userId} role="employer" items={employerChecklist({ ...d, companies: d.companies.map(c => c.id === company.id ? { ...c, logo_url: company.logo_url, about: company.about } : c) }, checkedMatches)} />
    <section data-tour="dashboard-stats" aria-label="Hiring numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard index={0} label="Live jobs" value={d.counts.live} icon={Briefcase} hint={d.counts.paused ? `${d.counts.paused} paused` : "Taking applications"} onClick={() => void navigate({ to: "/employer/jobs", search: { tab: "live" } })} />
      <StatCard index={1} label="Not reviewed" value={d.counts.applicants_new} icon={Users} hint={newThisWeek == null ? "Applicants still to review" : `${newThisWeek} applied this week`} onClick={() => void navigate({ to: "/employer/applicants", search: { status: "applied" } })} />
      <StatCard index={2} label="Interview stage" value={d.counts.interviews} icon={CalendarCheck} hint="Moved to Interview by you" onClick={() => void navigate({ to: "/employer/applicants", search: { status: "interview" } })} />
      <StatCard index={3} label="In review" value={d.counts.in_review} icon={FileText} hint="Waiting for approval" onClick={() => void navigate({ to: "/employer/jobs", search: { tab: "in_review" } })} />
    </section>
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="min-w-0 space-y-6 lg:col-span-2">
        <SectionCard tourTarget="dashboard-attention" title="Needs your attention" action={canMarkAll ? <Button variant="link" size="sm" className="h-auto px-0 text-xs" loading={markAll.isPending} loadingText="Marking…" onClick={() => markAll.mutate()}>Mark all as seen</Button> : undefined} bodyClassName="p-0">
          {attQ.isLoading ? <div className="space-y-2 p-4" aria-label="Loading">{[0, 1].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />)}</div>
            : attQ.isError ? <p role="alert" className="px-4 py-4 text-sm text-destructive">{attQ.error.message} <Button size="sm" variant="outline" className="ml-2" onClick={() => void attQ.refetch()}>Try again</Button></p>
            : attention.length ? <ul className="divide-y divide-border">{attention.map((item) => (
            <li key={item.key}>
              <Slot className="flex min-h-12 items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-hover">{cloneLink(item.link, <>
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", item.tone === "warning" ? "bg-warning-bg text-warning-fg" : "bg-info-bg text-info-fg")}><item.icon className="size-4" aria-hidden /></span>
                <span className="min-w-0 flex-1 text-ink">{item.text}</span>
                <span className="nums shrink-0 font-semibold text-ink">{item.count}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </>)}</Slot>
            </li>
          ))}</ul> : <p className="flex items-center gap-1.5 px-4 py-4 text-sm text-muted-foreground"><Check className="size-4 text-success-fg" aria-hidden />You're all caught up</p>}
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
        <SectionCard tourTarget="dashboard-plan" title="Your plan & credits">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">Plan</dt><dd className="truncate font-medium text-ink">{planQ.data ? (planQ.data.plan?.label ?? "No plan") : <span className="inline-block h-4 w-20 animate-pulse rounded bg-muted" />}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">Pack posts left</dt><dd className="nums font-medium text-ink">{planQ.data ? planQ.data.pack_credits : "—"}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">Interview credit</dt><dd className="nums font-medium text-ink">{creditsQ.data ? formatCents(creditsQ.data.balance_cents) : "—"}</dd></div>
          </dl>
          {planLine ? <p className="mt-3 text-xs text-muted-foreground">{planLine}</p> : null}
          <Button asChild variant="outline" size="sm" className="mt-4 w-full"><Link to="/employer/billing">Billing</Link></Button>
        </SectionCard>
        <SectionCard tourTarget="dashboard-matches" title="Matches">
          <p className="text-sm text-muted-foreground">{!liveJobs.length ? (d.jobs.length ? "Resume or post a job to see matches" : "Post a live job to see people who match it.") : matchesLoading ? <span className="inline-block h-4 w-40 animate-pulse rounded bg-muted" aria-label="Loading suggested candidates" /> : <span className="nums">{suggestedTotal === 1 ? "1 job seeker matches your live jobs" : `${suggestedTotal} job seekers match your live jobs`}</span>}</p>
          <Button asChild variant="outline" size="sm" className="mt-4 w-full"><Link to="/employer/matches"><Sparkles className="size-4" />See matches</Link></Button>
        </SectionCard>
        <SectionCard title="Quick actions" bodyClassName="p-2">
          <ul>{([["/employer/candidates", "Search candidates", Search], ["/employer/recruit", "Recruit", Megaphone], ["/employer/interviews", "Screening", Mic]] as const).map(([to, label, Icon]) => (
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
