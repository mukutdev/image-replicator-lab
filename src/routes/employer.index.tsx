import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Briefcase,
  Check,
  Eye,
  FileText,
  MapPin,
  MessageSquare,
  Sparkles,
  Star,
  Clock,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { CandidateProfileSheet } from "@/components/jobsanytime/CandidateProfileSheet";
import { AccountSummary } from "@/components/employer/AccountSummary";
import { UpgradeDialog } from "@/components/jobsanytime/UpgradeDialog";
import { contactLocked, detailsLocked, displayName } from "@/lib/employer-contact";
import { MatchBadge } from "@/components/jobsanytime";
import { useQuery } from "@tanstack/react-query";
import { StatCardSkeleton, TableSkeleton } from "@/components/motion/Skeletons";
import { SectionBoundary } from "@/components/ui/section-boundary";
import { companyJobCounts } from "@/lib/db/jobs";
import { companyApplicationsOverview, listEmployerApplicants } from "@/lib/db/applications";
import { friendlyError } from "@/lib/db/errors";
import { APPLICATION_STATUS_CLASS, APPLICATION_STATUS_LABEL } from "@/lib/employer-jobs";
import { TimeAgo } from "@/components/ui/time-ago";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import {
  candidatePool,
  currentEmployer,
  type PoolCandidate,
  employerJobMatches,
  type MatchedCandidate,
} from "@/mocks";

export const Route = createFileRoute("/employer/")({
  head: () => pageHead("Employer dashboard", "Your jobs, AI candidate matches and applications at a glance."),
  component: EmployerDashboard,
});



function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("");
}

function EmployerDashboard() {
  const { company } = Route.useRouteContext();
  const [shortlisted, setShortlisted] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setShortlisted((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const [open, setOpen] = useState<PoolCandidate | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const contact = (c: MatchedCandidate) => {
    if (contactLocked) return setUpgrade(true);
    setOpen(candidatePool.find((p) => p.id === c.id) ?? null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <CandidateProfileSheet c={open} onClose={() => setOpen(null)} locked={detailsLocked} />
      <UpgradeDialog open={upgrade} onOpenChange={setUpgrade} />
      <div>
        <p className="text-sm font-medium text-muted-foreground">{company.name}</p>
        <h1 className="mt-1 text-2xl font-bold text-ink sm:text-[32px] sm:leading-tight">Hiring overview</h1>
      </div>

      {/* AI matches */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
              <Sparkles className="size-3.5" aria-hidden /> AI matching
            </p>
            <h2 className="mt-1 text-2xl font-bold text-ink sm:text-[32px] sm:leading-tight">We found candidates for you</h2>
            <p className="text-sm text-muted-foreground">Top matches for each active job, ranked by fit. <span className="font-medium">Sample matches for now.</span></p>
          </div>
        </div>

        <div className="space-y-4">
          {employerJobMatches.map((j) => (
            <article key={j.job_id} className="rounded-xl border border-border bg-surface">
              <header className="flex flex-col gap-2 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-ink">{j.title}</h3>
                  <p className="nums text-sm text-muted-foreground">
                    <span className="font-semibold text-ink">{j.total}</span> candidates match ·{" "}
                    <span className="font-semibold text-match-strong-foreground">{j.strong} strong</span> ·{" "}
                    {j.active} actively looking
                  </p>
                </div>
                <Link to="/employer/matches" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover">
                  View all matches <ArrowRight className="size-4" aria-hidden />
                </Link>
              </header>
              <div className="grid gap-3 p-4 md:grid-cols-3">
                {j.top.map((c) => (
                  <MatchCandidate key={c.id} c={c} shortlisted={shortlisted.has(c.id)} onShortlist={() => toggle(c.id)} onContact={() => contact(c)} />
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Stats (real) */}
      <SectionBoundary label="stats">
        <DashboardStats />
      </SectionBoundary>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <SectionBoundary label="new applicants">
            <NewApplicants />
          </SectionBoundary>
          <SectionBoundary label="recent applications">
            <RecentApplications />
          </SectionBoundary>
        </div>

        {/* Plan */}
        <AccountSummary className="h-fit" />
      </div>
    </div>
  );
}

/** Latest 5 new applications; each opens the applicant panel on the Applicants page. */
function NewApplicants() {
  const q = useQuery({ queryKey: ["employer", "applicants", "new"], queryFn: () => listEmployerApplicants(undefined, "applied") });
  const rows = (q.data ?? []).slice(0, 5);
  return (
    <section className="min-w-0 rounded-xl border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 className="text-base font-semibold text-ink">New applicants</h2>
        <Link to="/employer/applicants" search={{ status: "applied" }} className="text-sm font-semibold text-primary hover:text-primary-hover">View all</Link>
      </div>
      {q.isLoading ? <div className="p-3"><TableSkeleton rows={3} /></div> : q.isError ? (
        <p role="alert" className="px-5 py-4 text-sm text-destructive">{friendlyError(q.error)}</p>
      ) : !rows.length ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">No new applicants right now. You're all caught up.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((a) => (
            <li key={a.application_id}>
              <Link
                to="/employer/applicants"
                search={{ app: a.application_id }}
                className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-background"
              >
                <Avatar className="size-9"><AvatarFallback className="bg-muted text-xs font-semibold text-ink">{initials(a.candidate_name)}</AvatarFallback></Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{a.candidate_name}</p>
                  <p className="truncate text-xs text-muted-foreground">{a.job_title} · <TimeAgo iso={a.applied_at} /></p>
                </div>
                <span className={cn("whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", APPLICATION_STATUS_CLASS[a.status])}>{APPLICATION_STATUS_LABEL[a.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MatchCandidate({ c, shortlisted, onShortlist, onContact }: { c: MatchedCandidate; shortlisted: boolean; onShortlist: () => void; onContact: () => void }) {
  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-border p-4 transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3">
        <Avatar className="size-10">
          <AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{initials(c.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{displayName(c.name, detailsLocked)}</p>
          <p className="truncate text-xs text-muted-foreground">{c.current_title}</p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground"><MapPin className="size-3.5" aria-hidden />{c.location}</p>
        </div>
      </div>
      <div className="mt-3"><MatchBadge tier={c.tier} reasons={c.reasons} /></div>
      <p className="mt-2 text-xs text-muted-foreground">{c.reasons.join(" · ")}</p>
      <div className="mt-4 flex gap-2">
        <Button size="sm" variant="outline" className="flex-1" onClick={onContact}>
          <MessageSquare className="size-4" aria-hidden />Contact
        </Button>
        <Button size="sm" variant="ghost" className={cn("flex-1", shortlisted && "text-featured")} aria-pressed={shortlisted} onClick={onShortlist}>
          <Star className={cn("size-4", shortlisted && "fill-current")} aria-hidden />{shortlisted ? "Shortlisted" : "Shortlist"}
        </Button>
      </div>
    </div>
  );
}

function useOverview() {
  const { company } = Route.useRouteContext();
  const jobs = useQuery({ queryKey: ["employer", "job-counts", company.id], queryFn: () => companyJobCounts(company.id) });
  const apps = useQuery({ queryKey: ["employer", "apps-overview", company.id], queryFn: () => companyApplicationsOverview(company.id) });
  return { jobs, apps };
}

function DashboardStats() {
  const { jobs, apps } = useOverview();
  if (jobs.isLoading || apps.isLoading) return <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{[0, 1, 2, 3].map((i) => <StatCardSkeleton key={i} />)}</section>;
  if (jobs.isError || apps.isError) return <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(jobs.error ?? apps.error)}</p>;
  const js = jobs.data ?? { total: 0, active: 0, pending: 0 };
  const stats: { label: string; value: number; hint: string; icon: LucideIcon }[] = [
    { label: "Active jobs", value: js.active, hint: `${js.total} total`, icon: Briefcase },
    { label: "Pending approval", value: js.pending, hint: "Waiting for review", icon: Clock },
    { label: "Applications", value: apps.data?.total ?? 0, hint: "All jobs", icon: FileText },
    { label: "New applicants", value: apps.data?.newCount ?? 0, hint: "Not reviewed yet", icon: Eye },
  ];
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {stats.map((s) => (
        <div key={s.label} className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{s.label}</p>
            <s.icon className="size-5 text-primary" aria-hidden />
          </div>
          <p className="nums mt-2 text-2xl font-bold text-ink">{s.value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>
        </div>
      ))}
    </section>
  );
}

function RecentApplications() {
  const { apps } = useOverview();
  const rows = apps.data?.recent ?? [];
  return (
    <section className="min-w-0 rounded-xl border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 className="text-base font-semibold text-ink">Recent applications</h2>
        <Link to="/employer/applicants" className="text-sm font-semibold text-primary hover:text-primary-hover">View all</Link>
      </div>
      {apps.isLoading ? <div className="p-3"><TableSkeleton rows={3} /></div> : !rows.length ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">No applications yet. They'll show up here as candidates apply.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-5 py-3">
              <Avatar className="size-9"><AvatarFallback className="bg-muted text-xs font-semibold text-ink">{initials(a.name)}</AvatarFallback></Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{a.name}</p>
                <p className="truncate text-xs text-muted-foreground">{a.job} · {new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</p>
              </div>
              <span className="whitespace-nowrap rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-ink">{APPLICATION_STATUS_LABEL[a.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
