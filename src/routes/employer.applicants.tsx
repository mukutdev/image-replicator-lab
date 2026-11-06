import { displayName } from "@/lib/display-name";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, Search, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { initialsOf } from "@/components/jobsanytime/PoolCandidateCard";
import { ApplicantPanel } from "@/components/employer/ApplicantPanel";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionBoundary } from "@/components/ui/section-boundary";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listEmployerApplicants } from "@/lib/db/applications";
import { employerDashboardQuery } from "@/lib/db/dashboards";
import { getJobById } from "@/lib/db/jobs";
import { candidateCardExtrasQuery, extrasByCandidate, jobMatchesQuery } from "@/lib/matching";
import { SuggestedCandidates } from "@/components/employer/SuggestedCandidates";
import { friendlyError } from "@/lib/db/errors";
import type { ApplicationStatus } from "@/lib/db/types";
import { APPLICATION_STATUS_CLASS, APPLICATION_STATUS_LABEL, APPLICATION_STATUSES } from "@/lib/employer-jobs";
import { pageHead } from "@/lib/seo";
import { TimeAgo } from "@/components/ui/time-ago";
import { cn } from "@/lib/utils";
import { useCallback, useState } from "react";
import { applicantCounts } from "@/lib/audit-behavior";
import { isWaiting, WAITING_DAYS } from "@/lib/feedback";
import { NotFitDialog } from "@/components/employer/NotFitDialog";

interface ApplicantsSearch {
  status?: string | undefined;
  job?: string | undefined;
  q?: string | undefined;
  app?: string | undefined;
  view?: string | undefined;
  waiting?: boolean | undefined;
}

export const Route = createFileRoute("/employer/applicants")({
  head: () => pageHead("Applicants", "Review everyone who applied to your jobs."),
  validateSearch: (s: Record<string, unknown>): ApplicantsSearch => ({
    ...(typeof s["status"] === "string" ? { status: s["status"] } : {}),
    ...(typeof s["job"] === "string" ? { job: s["job"] } : {}),
    ...(typeof s["q"] === "string" ? { q: s["q"] } : {}),
    ...(typeof s["app"] === "string" ? { app: s["app"] } : {}),
    ...(typeof s["view"] === "string" ? { view: s["view"] } : {}),
    ...(s["waiting"] === true || s["waiting"] === "1" || s["waiting"] === 1 ? { waiting: true } : {}),
  }),
  component: EmployerApplicants,
});

const TAB_LABEL: Record<string, string> = { all: "All", ...APPLICATION_STATUS_LABEL };

function EmployerApplicants() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { session } = Route.useRouteContext();
  const [notFit, setNotFit] = useState<{ id: string; name: string | null | undefined } | null>(null);
  const q = useQuery({ queryKey: ["employer", "applicants", session.userId, "all"], queryFn: () => listEmployerApplicants() });
  const dashQ = useQuery(employerDashboardQuery(session.userId));
  const jobId = search.job;
  const jobQ = useQuery({ queryKey: ["employer", "job", session.userId, jobId], queryFn: () => getJobById(jobId!), enabled: !!jobId });
  const job = jobQ.data ?? null;
  const matchesQ = useQuery({ ...jobMatchesQuery(session.userId, jobId!), enabled: !!jobId && job?.status === "active" });
  const view = search.view === "suggested" && jobId ? "suggested" : "applicants";

  const all = q.data ?? [];
  const extrasQ = useQuery(candidateCardExtrasQuery(session.userId, all.map((a) => a.candidate_id)));
  const extras = extrasByCandidate(extrasQ.data);
  const [viewed, setViewed] = useState<Set<string>>(new Set());
  const markViewed = useCallback((id: string) => setViewed(prev => prev.has(id) ? prev : new Set([...prev, id])), []);
  const tab = search.status && search.status in APPLICATION_STATUS_LABEL ? (search.status as ApplicationStatus) : "all";
  // The filter lists every job the employer posted, even ones with no applicants yet.
  const jobs = (dashQ.data?.jobs ?? []).map((j) => [j.id, j.title] as const);
  const needle = (search.q ?? "").trim().toLowerCase();

  const filtered = all.filter((a) => {
    if (tab !== "all" && a.status !== tab) return false;
    if (search.job && a.job_id !== search.job) return false;
    if (search.waiting && !isWaiting(a)) return false;
    if (needle && !`${a.candidate_name} ${a.candidate_email ?? ""}`.toLowerCase().includes(needle)) return false;
    return true;
  });

  const counts = applicantCounts(all, search.job);
  const countFor = (s: string) => counts[s] ?? 0;
  const setSearch = (patch: Partial<ApplicantsSearch>) =>
    void navigate({ search: (prev: ApplicantsSearch) => ({ ...prev, ...patch }), replace: true });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="Applicants" description="Everyone who applied to your jobs, newest first." />

      {jobId ? (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Applicants or suggested candidates">
          {(["applicants", "suggested"] as const).map((v) => (
            <Button
              variant="ghost"
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setSearch({ view: v === "applicants" ? undefined : v, app: undefined })}
              className={cn(
                "pill inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium",
                view === v ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface text-muted-foreground hover:text-ink",
              )}
            >
              {v === "applicants" ? "Applicants" : "Suggested candidates"}
              {v === "suggested" ? (
                matchesQ.data ? <span className="nums rounded-full bg-background px-1.5 text-xs">{matchesQ.data.length}</span> : job?.status === "active" ? <span className="h-3 w-5 animate-pulse rounded bg-muted" /> : null
              ) : null}
            </Button>
          ))}
        </div>
      ) : null}

      {view === "suggested" && jobId ? (
        <SectionBoundary label="suggested candidates">
          {jobQ.isLoading ? <TableSkeleton rows={3} /> : job ? (
            <SuggestedCandidates jobId={jobId} userId={session.userId} jobStatus={job.status} postType={job.post_type} />
          ) : (
            <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">This job couldn't be loaded.</div>
          )}
        </SectionBoundary>
      ) : (
      <>
      {/* Status tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {["all", ...APPLICATION_STATUSES].map((s) => (
          <Button
            variant="ghost"
            key={s}
            type="button"
            role="tab"
            aria-selected={tab === s}
            onClick={() => setSearch({ status: s === "all" ? undefined : s, app: undefined })}
            className={cn(
              "pill inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium",
              tab === s ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface text-muted-foreground hover:text-ink",
            )}
          >
            {TAB_LABEL[s]}
            {q.data ? <span className="nums rounded-full bg-background px-1.5 text-xs">{countFor(s)}</span> : <span className="h-3 w-5 animate-pulse rounded bg-muted" />}
          </Button>
        ))}
        <Button
          variant="ghost"
          type="button"
          aria-pressed={!!search.waiting}
          onClick={() => setSearch({ waiting: search.waiting ? undefined : true, app: undefined })}
          className={cn(
            "pill inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium",
            search.waiting ? "border-warning bg-warning/10 text-ink" : "border-border bg-surface text-muted-foreground hover:text-ink",
          )}
        >
          Waiting for an answer
          {q.data ? <span className="nums rounded-full bg-background px-1.5 text-xs">{all.filter((a) => (!search.job || a.job_id === search.job) && isWaiting(a)).length}</span> : null}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={search.q ?? ""}
            onChange={(e) => setSearch({ q: e.target.value || undefined, app: undefined })}
            placeholder="Search by name or email"
            className="pl-9"
            aria-label="Search applicants"
          />
        </div>
        <Select value={search.job ?? "all"} onValueChange={(v) => setSearch({ job: v === "all" ? undefined : v, app: undefined })}>
          <SelectTrigger className="sm:w-64" aria-label="Filter by job"><SelectValue placeholder="All jobs" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All jobs</SelectItem>
            {jobs.map(([id, title]) => <SelectItem key={id} value={id}>{title}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <SectionBoundary label="applicants list">
        {q.isLoading ? <TableSkeleton rows={5} /> : q.isError ? (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {friendlyError(q.error)} <Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>Try again</Button>
          </div>
        ) : !filtered.length ? (
          <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
            <UsersRound className="mx-auto size-8 text-muted-foreground" aria-hidden />
            <p className="mt-2 font-semibold text-ink">No applicants here</p>
            <p className="mt-1 text-sm text-muted-foreground">{all.length ? "Try a different filter or search." : "Applicants will show up here as job seekers apply."}</p><Button variant="outline" className="mt-3" asChild><Link to="/employer/jobs">Your jobs</Link></Button>
          </div>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {filtered.map((a) => (
              <li key={a.application_id} className="flex items-center">
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => setSearch({ app: a.application_id })}
                  className="grid h-auto min-h-16 w-full min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 whitespace-normal rounded-none px-4 py-3 text-left transition-colors hover:bg-background sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto] sm:px-5"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-10 shrink-0"><AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{initialsOf(displayName(a.candidate_name))}</AvatarFallback></Avatar>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 truncate font-semibold text-ink">
                        <span className="truncate">{displayName(a.candidate_name)}</span>
                        {extras.get(a.candidate_id)?.recently_active ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-match-strong px-2 py-0.5 text-[11px] font-semibold text-match-strong-foreground">
                            <span className="size-1.5 rounded-full bg-current" aria-hidden />Active
                          </span>
                        ) : null}
                      </span>
                      {a.headline ? <span className="block truncate text-xs text-muted-foreground">{a.headline}</span> : null}
                      {extras.get(a.candidate_id)?.education_level ? (
                        <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground"><GraduationCap className="size-3 shrink-0" aria-hidden />{extras.get(a.candidate_id)?.education_level}</span>
                      ) : null}
                    </span>
                  </span>
                  <span className="hidden min-w-0 sm:block">
                    <span className="block truncate text-sm text-foreground">{a.job_title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{[a.city, a.state].filter(Boolean).join(", ") || "—"}</span>
                  </span>
                  <TimeAgo iso={a.applied_at} className="nums hidden whitespace-nowrap text-xs text-muted-foreground sm:block" />
                  <span className="flex items-center gap-2">
                    {isWaiting(a) ? <span className="whitespace-nowrap rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-ink">Waiting {WAITING_DAYS}+ days</span> : null}
                    <span className={cn("whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", APPLICATION_STATUS_CLASS[a.status])}>{APPLICATION_STATUS_LABEL[a.status]}</span>
                    {viewed.has(a.application_id) ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><span className="size-1.5 rounded-full bg-primary" />Viewed</span> : <span className="hidden text-sm font-medium text-primary sm:inline">View</span>}
                  </span>
                </Button>
                {a.status !== "not_a_fit" && a.status !== "hired" ? (
                  <Button type="button" variant="outline" size="sm" className="mr-3 h-7 shrink-0 px-2 text-xs sm:mr-4" onClick={() => setNotFit({ id: a.application_id, name: a.candidate_name })}>
                    Not a fit
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </SectionBoundary>

      <NotFitDialog applicationId={notFit?.id ?? null} candidateName={notFit?.name} onClose={() => setNotFit(null)} />

      <SectionBoundary label="applicant details">
        <ApplicantPanel
          applicants={filtered}
          currentId={search.app ?? null}
          onSelect={(id) => setSearch({ app: id })}
          onClose={() => setSearch({ app: undefined })}
          onViewed={markViewed}
        />
      </SectionBoundary>

      <p className="text-xs text-muted-foreground">
        Looking for one job? Filter from <Link to="/employer/jobs" className="font-medium text-primary hover:underline">Your jobs</Link>.
      </p>
      </>
      )}
    </div>
  );
}
