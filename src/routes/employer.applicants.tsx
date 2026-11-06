import { displayName } from "@/lib/display-name";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, MoreHorizontal, Search, UsersRound, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { setApplicationStatus } from "@/lib/db/applications";
import { startConversation } from "@/lib/messaging";
import { StatusConfirmDialog } from "@/components/employer/StatusConfirmDialog";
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
import { APPLICATION_STATUS_CLASS, EMPLOYER_STATUS_LABEL, APPLICATION_STATUSES, NEXT_STEP, STAGE_HINT, statusConfirmCopy } from "@/lib/employer-jobs";
import { pageHead } from "@/lib/seo";
import { TimeAgo } from "@/components/ui/time-ago";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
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

const TAB_LABEL: Record<string, string> = { all: "All", ...EMPLOYER_STATUS_LABEL };
const GUIDE_KEY = (userId: string) => `ja:applicants-guide-dismissed:${userId}`;
const EMPTY_TAB: Record<string, string> = {
  applied: "No new applicants right now.",
  reviewed: "No one is shortlisted yet.",
  interview: "No one is at the interview stage yet.",
  hired: "No one is hired yet.",
  not_a_fit: "No one is marked Not a fit.",
  waiting: "No one is waiting for an answer.",
};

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
  const qc = useQueryClient();
  const tab = search.status && search.status in EMPLOYER_STATUS_LABEL ? (search.status as ApplicationStatus) : "all";
  const [guide, setGuide] = useState(false);
  useEffect(() => { try { setGuide(localStorage.getItem(GUIDE_KEY(session.userId)) !== "1"); } catch { setGuide(false); } }, [session.userId]);
  const dismissGuide = () => { setGuide(false); try { localStorage.setItem(GUIDE_KEY(session.userId), "1"); } catch { /* storage unavailable */ } };
  const [ask, setAsk] = useState<{ id: string; status: ApplicationStatus; name: string } | null>(null);
  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ApplicationStatus }) => setApplicationStatus(id, status),
    onSuccess: (_d, { status }) => { toast.success(`Moved to ${EMPLOYER_STATUS_LABEL[status]}`); void qc.invalidateQueries({ queryKey: ["employer"] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const message = useMutation({
    mutationFn: ({ candidate, job }: { candidate: string; job: string }) => startConversation(candidate, job),
    onSuccess: (id) => void navigate({ to: "/employer/messages", search: { c: id } }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });
  const nextStep = (id: string, status: ApplicationStatus, name: string) => {
    if (statusConfirmCopy(status, name)) setAsk({ id, status, name });
    else move.mutate({ id, status });
  };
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
            aria-selected={tab === s && !search.waiting}
            onClick={() => setSearch({ status: s === "all" ? undefined : s, waiting: undefined, app: undefined })}
            className={cn(
              "pill inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium",
              tab === s && !search.waiting ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface text-muted-foreground hover:text-ink",
            )}
          >
            {TAB_LABEL[s]}
            {q.data ? <span className="nums rounded-full bg-background px-1.5 text-xs">{countFor(s)}</span> : <span className="h-3 w-5 animate-pulse rounded bg-muted" />}
          </Button>
        ))}
        <Button
          variant="ghost"
          type="button"
          role="tab"
          aria-selected={!!search.waiting}
          onClick={() => setSearch({ waiting: true, status: undefined, app: undefined })}
          className={cn(
            "pill inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium",
            search.waiting ? "border-warning bg-warning/10 text-ink" : "border-border bg-surface text-muted-foreground hover:text-ink",
          )}
        >
          Waiting {WAITING_DAYS}+ days
          {q.data ? <span className="nums rounded-full bg-background px-1.5 text-xs">{all.filter((a) => (!search.job || a.job_id === search.job) && isWaiting(a)).length}</span> : null}
        </Button>
      </div>

      {!search.waiting && tab !== "all" && STAGE_HINT[tab] ? <p className="text-sm text-muted-foreground">{STAGE_HINT[tab]}</p> : null}
      {search.waiting ? <p className="text-sm text-muted-foreground">These applicants have waited more than {WAITING_DAYS} days. Give them an answer.</p> : null}

      {guide ? (
        <div className="relative rounded-xl border border-primary/30 bg-primary/5 p-4 pr-10">
          <p className="font-semibold text-ink">How applicants work</p>
          <ol className="mt-2 grid gap-2 text-sm text-foreground sm:grid-cols-3">
            <li><span className="font-semibold text-primary">1.</span> Review new applicants</li>
            <li><span className="font-semibold text-primary">2.</span> Shortlist and message</li>
            <li><span className="font-semibold text-primary">3.</span> Interview, then Hire or Not a fit</li>
          </ol>
          <Button variant="ghost" size="icon" className="absolute right-1 top-1" aria-label="Dismiss guide" onClick={dismissGuide}><X className="size-4" /></Button>
        </div>
      ) : null}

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
        ) : !all.length ? (
          <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
            <UsersRound className="mx-auto size-8 text-muted-foreground" aria-hidden />
            <p className="mt-2 font-semibold text-ink">No applicants yet. Share your job or check Suggested candidates.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button variant="outline" asChild><Link to="/employer/jobs">Share your job</Link></Button>
              <Button asChild><Link to="/employer/matches">Suggested candidates</Link></Button>
            </div>
          </div>
        ) : !filtered.length ? (
          <p className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted-foreground">
            {needle || search.job ? "No applicants match this search." : EMPTY_TAB[search.waiting ? "waiting" : tab] ?? "No applicants here."}
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {filtered.map((a) => {
              const name = displayName(a.candidate_name, "Name not added");
              const where = [a.job_title, [a.city, a.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
              const step = NEXT_STEP[a.status];
              const busy = move.isPending && move.variables?.id === a.application_id;
              return (
              <li key={a.application_id} className="flex items-center gap-2 pr-2 sm:pr-3">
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
                        <span className={cn("truncate", name === "Name not added" && "font-normal italic text-muted-foreground")}>{name}</span>
                        {extras.get(a.candidate_id)?.recently_active ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-match-strong px-2 py-0.5 text-[11px] font-semibold text-match-strong-foreground">
                            <span className="size-1.5 rounded-full bg-current" aria-hidden />Active
                          </span>
                        ) : null}
                      </span>
                      {where ? <span className="block truncate text-xs text-muted-foreground sm:hidden">{where}</span> : null}
                      {extras.get(a.candidate_id)?.education_level ? (
                        <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground"><GraduationCap className="size-3 shrink-0" aria-hidden />{extras.get(a.candidate_id)?.education_level}</span>
                      ) : null}
                    </span>
                  </span>
                  <span className="hidden min-w-0 sm:block">
                    {where ? <span className="block truncate text-sm text-foreground">{where}</span> : null}
                  </span>
                  <TimeAgo iso={a.applied_at} className="nums hidden whitespace-nowrap text-xs text-muted-foreground sm:block" />
                  <span className="flex items-center gap-2">
                    {isWaiting(a) ? <span className="whitespace-nowrap rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-ink">Waiting {WAITING_DAYS}+ days</span> : null}
                    <span className={cn("whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", APPLICATION_STATUS_CLASS[a.status])}>{EMPLOYER_STATUS_LABEL[a.status]}</span>
                  </span>
                </Button>
                {step ? (
                  <Button type="button" size="sm" variant="outline" className="hidden h-8 shrink-0 sm:inline-flex" disabled={busy} onClick={() => nextStep(a.application_id, step.to, displayName(a.candidate_name, "this applicant"))}>
                    {step.label}
                  </Button>
                ) : null}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="shrink-0" aria-label={`More actions for ${name}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {step ? <DropdownMenuItem className="sm:hidden" onClick={() => nextStep(a.application_id, step.to, displayName(a.candidate_name, "this applicant"))}>{step.label}</DropdownMenuItem> : null}
                    <DropdownMenuItem onClick={() => setSearch({ app: a.application_id })}>View profile</DropdownMenuItem>
                    <DropdownMenuItem disabled={message.isPending} onClick={() => message.mutate({ candidate: a.candidate_id, job: a.job_id })}>Message</DropdownMenuItem>
                    {a.status !== "not_a_fit" && a.status !== "hired" ? (
                      <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setNotFit({ id: a.application_id, name: a.candidate_name })}>Not a fit</DropdownMenuItem>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
              );
            })}
          </ul>
        )}
      </SectionBoundary>

      <StatusConfirmDialog request={ask} pending={move.isPending} onCancel={() => setAsk(null)}
        onConfirm={() => { if (ask) move.mutate({ id: ask.id, status: ask.status }); setAsk(null); }} />
      <NotFitDialog applicationId={notFit?.id ?? null} candidateName={notFit?.name} onClose={() => setNotFit(null)} />

      <SectionBoundary label="applicant details">
        <ApplicantPanel
          applicants={filtered}
          currentId={search.app ?? null}
          onSelect={(id) => setSearch({ app: id })}
          onClose={() => setSearch({ app: undefined })}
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
