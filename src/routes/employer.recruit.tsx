import { ContactAllowanceBanner } from "@/components/employer/ContactAllowanceBanner";
import { contactAllowanceQuery, canContactPerson, contactedCandidatesQuery } from "@/lib/package-access";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Megaphone, Plus, Send, X } from "lucide-react";
import { toast } from "sonner";
import { ApplicantAvatar } from "@/components/employer/ApplicantAvatar";
import { applicantName } from "@/lib/applicant-name";
import { EmptyState } from "@/components/jobsanytime/EmptyState";
import { MatchBadge } from "@/components/jobsanytime/MatchBadge";
import { PageHeader } from "@/components/jobsanytime/PageHeader";
import { PageContainer } from "@/components/app";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  defaultRecruitMessage,
  liveJobsQuery,
  previewRecruitMessage,
  recruitAi,
  recruitCampaignsQuery,
  recruitCandidatesQuery,
  recruitContactsQuery,
  recruitSend,
  recruitTierCounts,
  RECRUIT_MAX_SELECTED,
  RECRUIT_MAX_SKILLS,
  RECRUIT_MESSAGE_MAX,
  RECRUIT_REQUEST_MAX,
  RECRUIT_STAGE_LABELS,
  selectStrongCandidates,
  selectRecruitJob,
  toggleRecruitSelection,
  type RecruitCampaign,
  type RecruitCandidate,
  type RecruitCriteria,
  type RecruitLiveJob,
} from "@/lib/recruit-api";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { employerDashboardQuery } from "@/lib/db/dashboards";

export const Route = createFileRoute("/employer/recruit")({
  validateSearch: (s: { job?: unknown }): { job?: string } => (typeof s.job === "string" ? { job: s.job } : {}),
  head: () => pageHead("Recruit", "Describe who you need and reach out to suitable candidates."),
  component: RecruitPage,
});

function RecruitPage() {
  const { session, company } = Route.useRouteContext();
  const search = Route.useSearch();
  const userId = session.userId;
  const jobs = useQuery(liveJobsQuery(userId, company.id));
  const dashboard = useQuery(employerDashboardQuery(userId));
  const [jobId, setJobId] = useState<string>(search.job ?? "");
  const [tab, setTab] = useState<"find" | "outreach">("find");
  const [openCampaign, setOpenCampaign] = useState<string | null>(null);

  const job = useMemo(() => {
    const list = jobs.data ?? [];
    return selectRecruitJob(list, jobId);
  }, [jobs.data, jobId]);

  useEffect(() => {
    if (job && job.id !== jobId) setJobId(job.id);
  }, [job, jobId]);

  if (jobs.isLoading) {
    return (
      <PageContainer size="default" className="space-y-4">
        <PageHeader title="Recruit" description="Describe who you need and reach out to suitable candidates." />
        <Skeleton className="h-10 w-full max-w-sm" />
        <Skeleton className="h-40 w-full" />
      </PageContainer>
    );
  }

  if (!jobs.data?.length) {
    return (
      <PageContainer size="default" className="space-y-6">
        <PageHeader title="Recruit" description="Describe who you need and reach out to suitable candidates." />
        <EmptyState
          icon={Megaphone}
          title={dashboard.data?.jobs.length ? "Resume or post a job to see matches" : "Recruit works with a live job. Post a job first."}
          action={<Button asChild><Link to="/employer/jobs/new">Post a job</Link></Button>}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer size="wide">
      <PageHeader title="Recruit" description="Describe who you need and reach out to suitable candidates." />
      <ContactAllowanceBanner userId={userId} />

      <div role="tablist" aria-label="Recruit" className="flex gap-2 border-b border-border">
        {([["find", "Find candidates"], ["outreach", "Your outreach"]] as const).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
              tab === key ? "border-primary text-ink" : "border-transparent text-muted-foreground hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "outreach" ? (
      <div className="max-w-sm space-y-1.5">
        <Label htmlFor="recruit-job">Which job?</Label>
        <Select value={job?.id ?? ""} onValueChange={setJobId}>
          <SelectTrigger id="recruit-job" aria-label="Which job?" className="w-full">
            <SelectValue placeholder="Choose a job" />
          </SelectTrigger>
          <SelectContent>
            {jobs.data.map((j) => (
              <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      ) : null}

      {tab === "find" && job ? (
        <FindCandidates
          key={job.id}
          userId={userId}
          companyId={company.id}
          job={job}
          companyName={company.name}
          jobPicker={
      <div className="max-w-sm space-y-1.5">
        <Label htmlFor="recruit-job" className="sr-only">Which job?</Label>
        <Select value={job?.id ?? ""} onValueChange={setJobId}>
          <SelectTrigger id="recruit-job" aria-label="Which job?" className="w-full">
            <SelectValue placeholder="Choose a job" />
          </SelectTrigger>
          <SelectContent>
            {jobs.data.map((j) => (
              <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

          }
          onSent={(campaignId) => {
            setOpenCampaign(campaignId);
            setTab("outreach");
          }}
        />
      ) : null}
      {tab === "outreach" ? <Outreach userId={userId} jobId={job?.id ?? null} openCampaign={openCampaign} onOpenCampaign={setOpenCampaign} /> : null}
    </PageContainer>
  );
}

function FindCandidates({ userId, companyId, job, companyName, jobPicker, onSent }: { userId: string; companyId: string; job: RecruitLiveJob; companyName: string; jobPicker: ReactNode; onSent: (campaignId: string | null) => void }) {
  const qc = useQueryClient();
  const [request, setRequest] = useState("");
  const [criteria, setCriteria] = useState<RecruitCriteria | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [skipped, setSkipped] = useState<{ candidate_id: string; reason: string }[]>([]);
  const [newSkill, setNewSkill] = useState("");

  const minYears = criteria?.min_years ?? null;
  const skills = useMemo(() => criteria?.skills ?? [], [criteria]);

  const candidates = useQuery({
    ...recruitCandidatesQuery(userId, job.id, minYears, skills),
    enabled: searched,
  });

  const find = useMutation({
    mutationFn: () => recruitAi(job.id, request.trim()),
    onSuccess: (result) => {
      setCriteria(result.criteria);
      setRemoved(result.removed);
      setMessage(result.message || defaultRecruitMessage(job.title, companyName));
      setSearched(true);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Couldn't read that. Please try again.");
      setCriteria({ skills: [] });
      setRemoved([]);
      setMessage(defaultRecruitMessage(job.title, companyName));
      setSearched(true);
    },
  });

  const send = useMutation({
    mutationFn: () => recruitSend(job.id, selected, message, request, criteria ?? { skills: [] }),
    onSuccess: (result) => {
      toast.success(`Sent to ${result.sent}`);
      setSkipped(result.skipped);
      void qc.invalidateQueries({ queryKey: ["employer", "contact-allowance", userId] });
      void qc.invalidateQueries({ queryKey: ["employer", "contacted-candidates", userId] });
      const list = candidates.data ?? [];
      for (const skip of result.skipped) {
        const name = applicantName(list.find((c) => c.candidate_id === skip.candidate_id)?.display_name);
        toast.warning(`${name}: ${skip.reason}`);
      }
      setSelected([]);
      setConfirming(false);
      void qc.invalidateQueries({ queryKey: ["employer", "recruit", "candidates", userId, job.id] });
      void qc.invalidateQueries({ queryKey: ["employer", "recruit", "campaigns", userId] });
      onSent(result.campaign_id);
    },
    onError: (error) => {
      setConfirming(false);
      toast.error(error instanceof Error ? error.message : "Couldn't send. Please try again.");
    },
  });

  const toggle = (id: string) => {
    const next = toggleRecruitSelection(selected, id);
    if (next === null) {
      toast.info(`You can select up to ${RECRUIT_MAX_SELECTED} candidates at a time.`);
      return;
    }
    setSelected(next);
  };

  const addSkill = () => {
    const skill = newSkill.trim();
    if (!skill) return;
    if (skills.length >= RECRUIT_MAX_SKILLS) {
      toast.info(`Up to ${RECRUIT_MAX_SKILLS} skills.`);
      return;
    }
    if (!skills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
      setCriteria((c) => ({ ...(c ?? {}), skills: [...skills, skill] }));
    }
    setNewSkill("");
  };

  const allowance = useQuery(contactAllowanceQuery(userId));
  const contacted = useQuery(contactedCandidatesQuery(userId, companyId));
  const list = (candidates.data ?? []).map(c => ({ ...c, can_contact: c.can_contact && canContactPerson(allowance.data, c, contacted.data?.has(c.candidate_id)) }));
  const counts = recruitTierCounts(list);

  const canSend = selected.length > 0 && !!message.trim() && selected.every(id => list.some(c => c.candidate_id === id && c.can_contact));
  const criteriaLine = criteria ? [criteria.role, criteria.min_years != null ? `${criteria.min_years}+ years` : null, ...skills].filter(Boolean).join(" · ") : "";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
    <ol className="min-w-0 space-y-4">
      {contacted.error ? <li role="alert" className="list-none text-sm text-destructive">{contacted.error.message}</li> : null}
      {skipped.length ? <li className="list-none border-l-2 border-warning px-3 py-2 text-sm">{skipped.map((skip, i) => <p key={i}>{applicantName(list.find(c => c.candidate_id === skip.candidate_id)?.display_name)}: {skip.reason}</p>)}</li> : null}
      <RecruitStep n={1} title="Which job">{jobPicker}</RecruitStep>
      <RecruitStep n={2} title="Who do you need">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="recruit-request" className="sr-only">Who do you need?</Label>
          <span className="nums text-xs text-muted-foreground">{request.length}/{RECRUIT_REQUEST_MAX}</span>
        </div>
        <Textarea
          id="recruit-request"
          value={request}
          maxLength={RECRUIT_REQUEST_MAX}
          onChange={(e) => setRequest(e.target.value)}
          placeholder="e.g. Bookkeeper with 2+ years and QuickBooks, Sundays"
          rows={3}
        />
        <Button onClick={() => find.mutate()} loading={find.isPending} disabled={find.isPending}>
          Find candidates
        </Button>
      </div>
      </RecruitStep>

      {criteria ? (
        <RecruitStep n={3} title="Criteria">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {criteria.role ? <span className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-ink">Role: {criteria.role}</span> : null}
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-xs text-ink">
              Experience:
              <input
                aria-label="Minimum years of experience"
                type="number"
                min={0}
                className="nums w-12 bg-transparent text-xs focus:outline-none"
                value={criteria.min_years ?? ""}
                placeholder="Any"
                onChange={(e) => {
                  const value = e.target.value === "" ? null : Math.max(0, Number(e.target.value));
                  setCriteria((c) => ({ ...(c ?? {}), skills: c?.skills ?? [], min_years: value }));
                }}
              />
              {criteria.min_years != null ? <span>+ years</span> : null}
              {criteria.min_years != null ? (
                <button type="button" aria-label="Clear experience" onClick={() => setCriteria((c) => ({ ...(c ?? {}), skills: c?.skills ?? [], min_years: null }))} className="text-muted-foreground hover:text-ink">
                  <X className="size-3" aria-hidden />
                </button>
              ) : null}
            </span>
            {skills.map((skill) => (
              <span key={skill} className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-xs text-ink">
                {skill}
                <button
                  type="button"
                  aria-label={`Remove ${skill}`}
                  onClick={() => setCriteria((c) => ({ ...(c ?? {}), skills: (c?.skills ?? []).filter((s) => s !== skill) }))}
                  className="text-muted-foreground hover:text-ink"
                >
                  <X className="size-3" aria-hidden />
                </button>
              </span>
            ))}
            {skills.length < RECRUIT_MAX_SKILLS ? (
              <span className="inline-flex items-center gap-1">
                <Input
                  aria-label="Add skill"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
                  placeholder="Add skill"
                  className="h-7 w-24 px-2 text-xs"
                />
                <Button type="button" variant="ghost" size="sm" onClick={addSkill} aria-label="Add skill">
                  <Plus className="size-3.5" aria-hidden />
                </Button>
              </span>
            ) : null}
            {criteria.location ? <span className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-ink">Location: {criteria.location}</span> : null}
            {criteria.availability ? <span className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-ink">Availability: {criteria.availability}</span> : null}
            {criteria.pay ? <span className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-ink">Pay: {criteria.pay}</span> : null}
          </div>
          <p className="text-xs text-muted-foreground">Experience and skills narrow the list. The rest goes into your message.</p>
          {removed.length ? (
            <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              We left out: {removed.join(", ")}. We only match on job-related things.
            </p>
          ) : null}
        </div>
        </RecruitStep>
      ) : null}

      {searched ? (
        candidates.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : candidates.isError ? (
          <EmptyState title="Couldn't load candidates" description={candidates.error instanceof Error ? candidates.error.message : "Please try again."} action={<Button variant="outline" onClick={() => void candidates.refetch()}>Try again</Button>} />
        ) : (
          <>
          <RecruitStep n={4} title="Candidates">
          <div className="space-y-4">
            <p className="text-sm font-medium text-ink">
              Found {counts.total}: {counts.strong} Strong, {counts.good} Good, {counts.potential} Potential.
            </p>
            {list.length ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setSelected(selectStrongCandidates(list))}>Select all Strong</Button>
                <Button variant="ghost" size="sm" onClick={() => setSelected([])} disabled={!selected.length}>Clear</Button>
                <span className="nums text-xs text-muted-foreground">{selected.length}/{RECRUIT_MAX_SELECTED} selected</span>
              </div>
            ) : null}
            <div className="grid gap-3">
              {list.map((c) => (
                <RecruitCandidateCard key={c.candidate_id} candidate={c} selected={selected.includes(c.candidate_id)} onToggle={() => toggle(c.candidate_id)} />
              ))}
              {!list.length ? <EmptyState title="No candidates match yet" description="Try clearing the experience or skills filters." /> : null}
            </div>
            {job.post_type === "free" ? (
              <p className="text-xs text-muted-foreground">Free posts show your top 5 matches. Paid posts and plans show up to 25.</p>
            ) : null}
          </div>
          </RecruitStep>

          <RecruitStep n={5} title="Message">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="recruit-message">Your message</Label>
                <span className="nums text-xs text-muted-foreground">{message.length}/{RECRUIT_MESSAGE_MAX}</span>
              </div>
              <Textarea id="recruit-message" value={message} maxLength={RECRUIT_MESSAGE_MAX} onChange={(e) => setMessage(e.target.value)} rows={4} />
              <p className="text-xs text-muted-foreground">{"{first_name}"} becomes each person's first name.</p>
            </div>
          </RecruitStep>
          {/* Phones: Send bar stays reachable at the bottom (clear of the tab bar and post button). */}
          <li className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 list-none pr-20 lg:hidden">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 shadow-overlay">
              <span className="nums text-sm text-muted-foreground">{selected.length} selected</span>
              <Button onClick={() => setConfirming(true)} disabled={!canSend}><Send className="size-4" aria-hidden />Send to {selected.length}</Button>
            </div>
          </li>
          </>
        )
      ) : null}
    </ol>

    <aside className="hidden lg:sticky lg:top-24 lg:block">
      <section aria-label="Summary" className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-card">
        <h2 className="text-h3 font-semibold text-ink">Summary</h2>
        {searched ? (
          <>
            <dl className="space-y-2 text-sm">
              <div><dt className="text-xs text-muted-foreground">Job</dt><dd className="truncate font-medium text-ink">{job.title}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Criteria</dt><dd className="text-ink">{criteriaLine || "Any"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Selected</dt><dd className="nums font-medium text-ink">{selected.length} of {RECRUIT_MAX_SELECTED}</dd></div>
            </dl>
            <div><p className="text-xs text-muted-foreground">Message preview</p><p className="mt-1 line-clamp-6 rounded-md bg-muted px-3 py-2 text-xs text-ink">{previewRecruitMessage(message) || "—"}</p></div>
            <Button className="w-full" onClick={() => setConfirming(true)} disabled={!canSend}><Send className="size-4" aria-hidden />Send to {selected.length}</Button>
          </>
        ) : (
          <ol className="space-y-2 text-sm text-muted-foreground">
            <li><span className="font-semibold text-primary">1.</span> Pick a live job and describe who you need.</li>
            <li><span className="font-semibold text-primary">2.</span> Check the criteria and choose candidates.</li>
            <li><span className="font-semibold text-primary">3.</span> Review your message and send.</li>
          </ol>
        )}
      </section>
    </aside>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Send to {selected.length} {selected.length === 1 ? "candidate" : "candidates"}?</DialogTitle>
            <DialogDescription>They'll get an email invite to apply and a message in JobsAnytime. Replies come to Messages.</DialogDescription>
          </DialogHeader>
          <p className="rounded-md bg-muted px-3 py-2 text-sm text-ink">{previewRecruitMessage(message)}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button onClick={() => send.mutate()} loading={send.isPending} disabled={send.isPending}>Send</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Numbered step card for the Recruit flow. */
function RecruitStep({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="list-none rounded-xl border border-border bg-surface p-4">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
        <span className="nums flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700" aria-hidden>{n}</span>
        {title}
      </h2>
      {children}
    </li>
  );
}

function RecruitCandidateCard({ candidate: c, selected, onToggle }: { candidate: RecruitCandidate; selected: boolean; onToggle: () => void }) {
  const place = [c.city, c.state].filter(Boolean).join(", ");
  const stateLabel = c.applied ? "Applied" : c.invited ? "Already invited" : c.contacted ? "Contacted" : "Not accepting messages";
  return (
    <article className="rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <ApplicantAvatar name={applicantName(c.display_name)} className="size-11" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{applicantName(c.display_name)}</p>
            {c.headline ? <p className="truncate text-sm text-muted-foreground">{c.headline}</p> : null}
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {place ? <span>{place}</span> : null}
              {c.years_experience != null ? <span className="nums">{c.years_experience} yrs experience</span> : null}
            </p>
          </div>
        </div>
        {c.tier ? <MatchBadge tier={c.tier} reasons={c.reasons} className="shrink-0" /> : null}
      </div>

      {c.reasons.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {c.reasons.slice(0, 4).map((r) => (
            <span key={r} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{r}</span>
          ))}
        </div>
      ) : null}

      {c.skill_hits.length ? <p className="mt-3 text-xs text-muted-foreground">Has: {c.skill_hits.join(", ")}</p> : null}

      <div className="mt-4 flex items-center gap-2">
        {c.can_contact ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink">
            <Checkbox checked={selected} onCheckedChange={onToggle} aria-label={`Select ${applicantName(c.display_name)}`} />
            Select
          </label>
        ) : (
          <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">{stateLabel}</span>
        )}
      </div>
    </article>
  );
}

function Outreach({ userId, jobId, openCampaign, onOpenCampaign }: { userId: string; jobId: string | null; openCampaign: string | null; onOpenCampaign: (id: string | null) => void }) {
  const campaigns = useQuery(recruitCampaignsQuery(userId, jobId));

  if (campaigns.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (campaigns.isError) {
    return <EmptyState title="Couldn't load outreach" description={campaigns.error instanceof Error ? campaigns.error.message : "Please try again."} action={<Button variant="outline" onClick={() => void campaigns.refetch()}>Try again</Button>} />;
  }
  if (!campaigns.data?.length) {
    return <EmptyState icon={Megaphone} title="No outreach yet. Find candidates for a live job and send your first message." />;
  }

  const open = campaigns.data.find((c) => c.campaign_id === openCampaign);

  return (
    <div className="space-y-3">
      {campaigns.data.map((c) => (
        <CampaignCard key={c.campaign_id} campaign={c} open={openCampaign === c.campaign_id} onToggle={() => onOpenCampaign(openCampaign === c.campaign_id ? null : c.campaign_id)} />
      ))}
      {open ? <CampaignContacts userId={userId} campaignId={open.campaign_id} jobId={open.job_id} /> : null}
    </div>
  );
}

function CampaignCard({ campaign: c, open, onToggle }: { campaign: RecruitCampaign; open: boolean; onToggle: () => void }) {
  const funnel: [string, number][] = [
    ["Contacted", c.contacted],
    ["Replied", c.replied],
    ["Applied", c.applied],
    ["Interview", c.interview],
    ["Hired", c.hired],
  ];
  if (c.not_interested > 0) funnel.push(["Not interested", c.not_interested]);
  return (
    <article className="rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-ink">{c.job_title}</p>
          <p className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
          {c.request ? <p className="mt-1 text-sm text-muted-foreground">{c.request}</p> : null}
        </div>
        <Button variant="outline" size="sm" onClick={onToggle} aria-expanded={open}>
          {open ? "Close" : "Open"}
        </Button>
      </div>
      <p className="nums mt-3 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground">
        {funnel.map(([label, n], i) => (
          <span key={label}>
            {i > 0 ? "· " : ""}{label} {n}
          </span>
        ))}
      </p>
    </article>
  );
}

function CampaignContacts({ userId, campaignId, jobId }: { userId: string; campaignId: string; jobId: string }) {
  const contacts = useQuery(recruitContactsQuery(userId, campaignId));
  if (contacts.isLoading) return <Skeleton className="h-32 w-full" />;
  if (contacts.isError) return <p className="text-sm text-destructive">{contacts.error instanceof Error ? contacts.error.message : "Couldn't load this outreach."}</p>;
  if (!contacts.data?.length) return null;
  return (
    <div className="space-y-2 rounded-xl border border-border bg-surface p-4">
      {contacts.data.map((c) => {
        const place = [c.city, c.state].filter(Boolean).join(", ");
        return (
          <div key={c.contact_id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 last:border-0">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                {applicantName(c.display_name)}
                {c.tier ? <MatchBadge tier={c.tier} className="px-2 py-0.5" /> : null}
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{RECRUIT_STAGE_LABELS[c.stage]}</span>
              </p>
              <p className="truncate text-xs text-muted-foreground">{[c.headline, place].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {c.conversation_id ? (
                <Button asChild variant="outline" size="sm">
                  <Link to="/employer/messages" search={{ c: c.conversation_id }}>Open chat</Link>
                </Button>
              ) : null}
              {c.application_id ? (
                <Button asChild variant="outline" size="sm">
                  <Link to="/employer/applicants" search={{ job: jobId, app: c.application_id }}>View application</Link>
                </Button>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
