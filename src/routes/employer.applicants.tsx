import { CandidateAvatars } from "@/components/jobsanytime/CandidateAvatar";
import { StepHint } from "@/components/employer/StepHint";
import { applicantName as displayName } from "@/lib/applicant-name";
import { PageContainer } from "@/components/app";
import { ApplicantAvatar } from "@/components/employer/ApplicantAvatar";
import { ReferredByChip } from "@/components/jobsanytime/ReferralBonus";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, RotateCcw, Search, UsersRound, X } from "lucide-react";
import { StageDialog, type StageRequest } from "@/components/employer/StageDialogs";
import { StageMenu } from "@/components/employer/ApplicantPanel";
import { seenIdsQuery } from "@/lib/employer-seen";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { setApplicationStatus } from "@/lib/db/applications";
import { startConversation } from "@/lib/messaging";
import { StatusConfirmDialog } from "@/components/employer/StatusConfirmDialog";
import { PageHeader } from "@/components/jobsanytime";
import { FilterChip } from "@/components/app/FilterChip";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ApplicantPanel } from "@/components/employer/ApplicantPanel";
import { TableSkeleton } from "@/components/motion/Skeletons";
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
import { Checkbox } from "@/components/ui/checkbox";
import { ATS_BULK_MAX, atsName, atsSend, atsStatusQuery, sendToast } from "@/lib/ats";
import { AtsChip } from "@/components/employer/AtsChip";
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

const APPLICANTS_LIST_CAP = 500;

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
  // The list holds the newest 500, so a picked job loads its own applicants in full.
  const q = useQuery({ queryKey: ["employer", "applicants", session.userId, search.job ?? "all"], queryFn: () => listEmployerApplicants(search.job) });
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
  const [stage, setStage] = useState<StageRequest | null>(null);
  const seenQ = useQuery(seenIdsQuery(session.userId, "application"));
  const isNew = (id: string) => !!seenQ.data && !seenQ.data.has(id);
  const [ask, setAsk] = useState<{ id: string; status: ApplicationStatus; name: string } | null>(null);
  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ApplicationStatus }) => setApplicationStatus(id, status),
    onSuccess: (_d, { status }) => { toast.success(`Moved to ${EMPLOYER_STATUS_LABEL[status]}`); void qc.invalidateQueries({ queryKey: ["employer"] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const message = useMutation({
    mutationFn: ({ candidate, job }: { candidate: string; job: string }) => startConversation(candidate, job),
    onSuccess: (id) => void navigate({ to: "/employer/messages", search: { c: id } }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "That didn't go through. Check your connection and try again."),
  });
  const atsQ = useQuery(atsStatusQuery(session.userId));
  const atsOn = !!atsQ.data?.connected && atsQ.data.status === "ok";
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const togglePick = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else if (n.size < ATS_BULK_MAX) n.add(id); else toast.error(`Pick up to ${ATS_BULK_MAX} at a time`); return n; });
  const sendAts = useMutation({
    mutationFn: (ids: string[]) => atsSend(ids),
    onSuccess: (n) => { toast.success(sendToast(n, atsQ.data?.provider)); setPicked(new Set()); void qc.invalidateQueries({ queryKey: ["employer", "ats", session.userId] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "That didn't go through. Try again."),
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
    <CandidateAvatars ids={all.map(a => a.candidate_id)}>
    <PageContainer size="wide" className="space-y-5">
      <PageHeader title="Applicants" description="Everyone who applied to your jobs, newest first." />

      {jobId ? (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Applicants or suggested candidates">
          {(["applicants", "suggested"] as const).map((v) => (
            <FilterChip
              key={v}
              role="tab"
              selected={view === v}
              onClick={() => setSearch({ view: v === "applicants" ? undefined : v, app: undefined })}
              {...(v === "suggested" && matchesQ.data ? { count: matchesQ.data.length } : {})}
              {...(v === "suggested" && !matchesQ.data ? { loading: job?.status === "active" } : {})}
            >
              {v === "applicants" ? "Applicants" : "Matches"}
            </FilterChip>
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
      {/* Status tabs with counts */}
      <Tabs
        value={search.waiting ? "waiting" : tab}
        onValueChange={(v) => setSearch(v === "waiting" ? { waiting: true, status: undefined, app: undefined } : { status: v === "all" ? undefined : v, waiting: undefined, app: undefined })}
      >
        <TabsList data-tour="applicant-stages" aria-label="Filter by status" className="flex h-auto w-full flex-wrap justify-start gap-1">
          {["all", ...APPLICATION_STATUSES].map((s) => (
            <TabsTrigger key={s} value={s}>
              {TAB_LABEL[s]}
              <span className="nums ml-1 text-xs text-muted-foreground">{q.data ? countFor(s) : "…"}</span>
            </TabsTrigger>
          ))}
          <TabsTrigger value="waiting">
            Waiting {WAITING_DAYS}+ days
            <span className="nums ml-1 text-xs text-muted-foreground">{q.data ? all.filter((a) => (!search.job || a.job_id === search.job) && isWaiting(a)).length : "…"}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {!search.waiting && tab !== "all" && STAGE_HINT[tab] ? <p className="text-sm text-muted-foreground">{STAGE_HINT[tab]}</p> : null}
      {search.waiting ? <p className="text-sm text-muted-foreground">These applicants have waited more than {WAITING_DAYS} days. Give them an answer.</p> : null}
      {!search.job && all.length >= APPLICANTS_LIST_CAP ? <p className="text-sm text-muted-foreground">Showing your newest {APPLICANTS_LIST_CAP} applicants. Pick a job to see all of its applicants.</p> : null}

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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
          <SelectTrigger data-tour="applicant-job-filter" className="sm:w-64" aria-label="Filter by job"><SelectValue placeholder="All jobs" /></SelectTrigger>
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
            <p className="mt-2 font-semibold text-ink">No applicants yet. Share your job or check Matches.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button variant="outline" asChild><Link to="/employer/jobs">Share your job</Link></Button>
              <Button asChild><Link to="/employer/matches">Matches</Link></Button>
            </div>
          </div>
        ) : !filtered.length ? (
          <p className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted-foreground">
            {needle || search.job ? "No applicants match this search." : EMPTY_TAB[search.waiting ? "waiting" : tab] ?? "No applicants here."}
          </p>
        ) : (
          <TooltipProvider delayDuration={200}>
          {atsOn && picked.size ? (
            <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-2 text-sm">
              <span className="nums font-medium text-ink">{picked.size} selected</span>
              <Button size="sm" disabled={sendAts.isPending} onClick={() => sendAts.mutate([...picked])}>Send to {atsName(atsQ.data?.provider)}</Button>
              <Button size="sm" variant="ghost" onClick={() => setPicked(new Set())}>Clear</Button>
            </div>
          ) : null}
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full bg-primary" />New, not opened yet</span><span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full bg-success-dot" />Active in the last 14 days</span></p>
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div aria-hidden className="hidden border-b border-border bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground lg:grid lg:grid-cols-[35%_30%_10%_10%_15%]">
            <span>Candidate</span><span>Job</span><span>Applied</span><span>Stage</span><span className="text-right">Next step</span>
          </div>
          <ul className="divide-y divide-border">
            {filtered.map((a) => {
              const name = displayName(a.candidate_name);
              const livesIn = [a.city, a.state].filter(Boolean).join(", ");
              const step = NEXT_STEP[a.status];
              const busy = move.isPending && move.variables?.id === a.application_id;
              return (
              <li key={a.application_id} className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-[35%_30%_10%_10%_15%] lg:gap-0 lg:px-3">
                <div className="flex min-w-0 items-center gap-2">
                {atsOn ? <Checkbox aria-label={`Select ${name}`} checked={picked.has(a.application_id)} onCheckedChange={() => togglePick(a.application_id)} /> : null}
                <Button data-tour="applicant-open" variant="ghost" onClick={() => setSearch({ app: a.application_id })} className="h-auto min-w-0 justify-start gap-3 whitespace-normal p-0 pr-2 text-left">
                  <ApplicantAvatar name={a.candidate_name} seed={a.candidate_id} />
                  <span className="min-w-0"><span className="flex min-w-0 items-center gap-1.5">{isNew(a.application_id) ? <span role="img" aria-label="New — not opened yet" title="New — not opened yet" className="size-2 shrink-0 rounded-full bg-primary" /> : null}<span className="truncate font-semibold text-ink" title={name}>{name}</span>{extras.get(a.candidate_id)?.recently_active ? <Tooltip><TooltipTrigger asChild><span role="img" aria-label="Active in the last 14 days" className="size-2 shrink-0 rounded-full bg-success-dot" /></TooltipTrigger><TooltipContent>Active in the last 14 days</TooltipContent></Tooltip> : null}</span>
                    {livesIn ? <span className="mt-0.5 block text-xs text-muted-foreground">Lives in {livesIn}</span> : null}
                    <span className="mt-1 flex flex-wrap gap-1">
                      <ReferredByChip name={a.referred_by_name} bonus={a.referral_bonus} flagged={a.referral_flagged} />
                      <AtsChip userId={session.userId} applicationId={a.application_id} />
                      {isWaiting(a) ? <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] text-ink">Waiting {WAITING_DAYS}+ days</span> : null}
                    </span>
                    {extras.get(a.candidate_id)?.education_level ? <span className="mt-1 flex min-w-0 items-center gap-1 text-xs text-muted-foreground"><GraduationCap className="size-3 shrink-0" /><span className="truncate" title={extras.get(a.candidate_id)?.education_level ?? undefined}>{extras.get(a.candidate_id)?.education_level}</span></span> : null}
                  </span>
                </Button>
                </div>
                <div className="min-w-0 self-center pr-2"><p className="truncate text-sm text-foreground" title={a.job_title}>{a.job_title}</p></div>
                <TimeAgo iso={a.applied_at} className="nums min-w-0 self-center truncate text-xs text-muted-foreground" />
                <div className="min-w-0 self-center pr-1"><span title={EMPLOYER_STATUS_LABEL[a.status]} className={cn("inline-block max-w-full truncate rounded-full px-2 py-0.5 text-xs font-semibold", APPLICATION_STATUS_CLASS[a.status])}>{EMPLOYER_STATUS_LABEL[a.status]}</span></div>
                <div className="flex min-w-0 items-center justify-end gap-1">
                {step ? <StepHint text={step.hint}><Button type="button" size="sm" variant="outline" className="min-h-11 min-w-0 flex-1 px-1 text-xs" title={step.hint ? undefined : step.label} disabled={busy} onClick={() => nextStep(a.application_id, step.to, displayName(a.candidate_name))}><span className="truncate">{step.label}</span></Button></StepHint> : null}
                {a.status === "not_a_fit" ? <Button type="button" size="sm" variant="outline" className="min-h-11 min-w-0 flex-1 px-1 text-xs" onClick={() => setStage({ kind: "reopen", id: a.application_id, name, status: a.status })}><RotateCcw className="size-3.5" />Reopen</Button> : null}
                <StageMenu status={a.status} name={name}
                  onBack={() => setStage({ kind: a.status === "hired" ? "undo" : "back", id: a.application_id, name, status: a.status })}
                  onNotFit={() => setNotFit({ id: a.application_id, name: a.candidate_name })}
                  extra={<>
                    <DropdownMenuItem onClick={() => setSearch({ app: a.application_id })}>View profile</DropdownMenuItem>
                    {atsOn ? <DropdownMenuItem disabled={sendAts.isPending} onClick={() => sendAts.mutate([a.application_id])}>Send to ATS</DropdownMenuItem> : null}
                    <DropdownMenuItem data-tour="applicant-message" disabled={message.isPending} onClick={() => message.mutate({ candidate: a.candidate_id, job: a.job_id })}>Message</DropdownMenuItem>
                  </>} />
                </div>
              </li>
              );
            })}
          </ul>
          </div>
          </TooltipProvider>
        )}
      </SectionBoundary>

      <StageDialog request={stage} onClose={() => setStage(null)} />
      <StatusConfirmDialog request={ask ? { ...ask, referred_by_name: all.find(a => a.application_id === ask.id)?.referred_by_name, referral_bonus: all.find(a => a.application_id === ask.id)?.referral_bonus } : null} pending={move.isPending} onCancel={() => setAsk(null)}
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

      </>
      )}
    </PageContainer>
    </CandidateAvatars>
  );
}
