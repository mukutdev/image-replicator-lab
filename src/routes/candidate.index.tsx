import { NextSteps } from "@/components/candidate/NextSteps";
import { PageContainer, SectionCard } from "@/components/app";
import { SHOW_UPCOMING } from "@/config/features";
import { photoChecklist, seekerChecklist } from "@/lib/get-started";
import { profileProgress } from "@/lib/candidate-workspace";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Bell, FileText } from "lucide-react";
import { myInvitesQuery, newInviteCount } from "@/lib/matching";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TimeAgo } from "@/components/ui/time-ago";
import { RecommendedJobs } from "@/components/jobsanytime/RecommendedJobs";
import { seekerDashboardQuery } from "@/lib/db/dashboards";
import { CANDIDATE_STATUS } from "@/lib/candidate-workspace";
import { pageHead } from "@/lib/seo";
import { candidateProfileKey, resumeFileName } from "@/components/candidate/ResumeFileCard";
import { getMyCandidateProfile } from "@/lib/db/profiles";
import { seekerMatchesQuery } from "@/lib/matching";
import { unreadMessagesQuery } from "@/lib/messaging";
import { myInterviewSessions } from "@/lib/prescreen";

export const Route = createFileRoute("/candidate/")({
  head: () => pageHead("Your dashboard", "Your jobs, applications, saved jobs and email alerts."),
  loader: ({ context }) => {
    const { queryClient: qc, session } = context;
    const id = session.userId;
    // One parallel round: profile, matches, invites, unread messages and interviews start with the dashboard.
    void qc.prefetchQuery(seekerMatchesQuery(id));
    void qc.prefetchQuery(myInvitesQuery(id));
    void qc.prefetchQuery(unreadMessagesQuery(id));
    void qc.prefetchQuery({ queryKey: candidateProfileKey(id), queryFn: getMyCandidateProfile });
    void qc.prefetchQuery({ queryKey: ["candidate", "interview-sessions", id], queryFn: () => myInterviewSessions(id) });
    return qc.ensureQueryData(seekerDashboardQuery(id));
  },
  component: CandidateDashboard,
});

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function CandidateDashboard() {
  const { session } = Route.useRouteContext();
  const { data: d } = useSuspenseQuery(seekerDashboardQuery(session.userId));
  const invites = useQuery(myInvitesQuery(session.userId));
  const newInvites = invites.data ? newInviteCount(invites.data) : 0;
  const first = d.name?.trim() && !d.name.includes("@") ? d.name.trim().split(/\s+/)[0] : "";
  const cp = useQuery({ queryKey: candidateProfileKey(session.userId), queryFn: getMyCandidateProfile });
  // Same fields the Profile page shows, so tips never point at something already done.
  const live = cp.data;
  // Aron #10: same checklist as the Profile page (photo included), so "N things left" matches what Profile lists.
  const progress = profileProgress([...seekerChecklist(live ? { ...d, profile: { ...d.profile, has_resume: !!live.resume_path || d.profile.has_resume, preferred_categories: live.preferred_categories ?? d.profile.preferred_categories, visible_to_employers: !!live.visible_to_employers } } : d), ...(live ? [photoChecklist(live.avatar_path)] : [])]);
  // The heading counts the same list the "Jobs for you" cards come from.
  const matches = useQuery(seekerMatchesQuery(session.userId));
  const jobCount = matches.data?.length ?? 0;
  const summary = [jobCount ? plural(jobCount, "job for you", "jobs for you") : null, newInvites ? plural(newInvites, "new invite", "new invites") : null, d.counts.interviews ? plural(d.counts.interviews, "interview", "interviews") : null].filter(Boolean).join(" · ");
  const firstOpen = progress.open[0];
  const file = live?.resume_path;
  return <PageContainer size="wide" className="space-y-6">
    <PageHeader title={first ? `Hi ${first}` : "Hi there"} description={summary || "Here's what's happening with your job search."} />
    <NextSteps userId={session.userId} profileStep={progress.percent < 100 && firstOpen ? { left: progress.open.length, to: firstOpen.to } : null} />
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="min-w-0 space-y-6 lg:col-span-2">
        <SectionCard tourTarget="seeker-recommended" title="Jobs for you" description={matches.data?.length && matches.data.every((m) => m.tier == null) ? "Newest jobs. Complete your profile to get jobs matched to you." : "Picked from your profile, work history and the fields you chose."} action={<Button asChild variant="link" className="min-h-11"><Link to="/candidate/matches">{jobCount > 5 ? `See all ${jobCount}` : "See all"}</Link></Button>}>
          <RecommendedJobs userId={session.userId} limit={5} />
        </SectionCard>
        <SectionCard tourTarget="seeker-applications" title="Your applications" action={<Button asChild variant="link" className="min-h-11"><Link to="/candidate/applications">See all</Link></Button>}>
          {d.recent_applications.length ? <ul className="divide-y divide-border">{d.recent_applications.slice(0, 5).map((a) => <li key={a.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0"><Link preload={false} to="/jobs/$slug" params={{ slug: a.job_slug }} className="block truncate font-semibold text-ink hover:text-primary">{a.job_title}</Link><p className="text-sm text-muted-foreground">{a.company} · <TimeAgo iso={a.applied_at} /></p></div><span className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${CANDIDATE_STATUS[a.status].className}`}>{CANDIDATE_STATUS[a.status].label}</span></li>)}</ul>
            : <div className="py-4 text-sm text-muted-foreground"><p>No applications yet.</p><Button asChild className="mt-3 min-h-11"><Link to="/jobs">Find jobs</Link></Button></div>}
        </SectionCard>
      </div>
      <aside className="min-w-0 space-y-6">
        <SectionCard tourTarget="seeker-strength" title="Profile strength">
          <div className="flex items-center gap-4"><div role="progressbar" aria-label="Profile strength" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} className="relative size-16 shrink-0"><svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden><circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted" /><circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="8" pathLength="100" strokeDasharray={`${progress.percent} 100`} className="text-primary" /></svg><span className="nums absolute inset-0 flex items-center justify-center text-sm font-semibold text-ink">{progress.percent}%</span></div>
            <div className="min-w-0 text-sm">{firstOpen && progress.percent < 100 ? <><p className="text-muted-foreground">Next: {firstOpen.label}</p><Button asChild variant="link" className="h-auto min-h-11 px-0"><Link to={firstOpen.to}>Improve</Link></Button></> : <p className="text-ink">Your profile is complete.</p>}</div></div>
        </SectionCard>
        <SectionCard title="Resume">
          <div className="flex items-start gap-3 text-sm"><FileText className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden /><div className="min-w-0">{d.profile.has_resume ? <><p className="truncate font-medium text-ink">{file ? resumeFileName(file, live?.resume_file_name) : "Resume on file"}</p><p className="text-muted-foreground">Employers see it when you apply.</p></> : <p className="text-muted-foreground">No resume yet</p>}</div></div>
          <Button asChild variant="outline" className="mt-3 min-h-11 w-full"><Link to={d.profile.has_resume ? "/candidate/resume" : "/resume"}>{d.profile.has_resume ? "Build or update resume" : "Upload or build one"}</Link></Button>
        </SectionCard>
        <SectionCard tourTarget="seeker-alerts" title="Job alerts">
          <div className="flex items-center gap-3 text-sm"><Bell className="size-5 shrink-0 text-muted-foreground" aria-hidden /><p className="text-muted-foreground">{d.counts.alerts ? `${plural(d.counts.alerts, "alert", "alerts")} on` : "No alerts yet"}</p>{d.counts.saved ? <Badge variant="secondary" className="ml-auto">{plural(d.counts.saved, "saved job", "saved jobs")}</Badge> : null}</div>
          <Button asChild variant="outline" className="mt-3 min-h-11 w-full"><Link to="/candidate/alerts">Manage</Link></Button>
        </SectionCard>
      </aside>
    </div>
    {SHOW_UPCOMING ? <p className="text-sm text-muted-foreground">WhatsApp alerts coming soon</p> : null}
  </PageContainer>;
}
