import { employerName, jobEmployer } from "@/lib/job-employer";
import { InterviewReminder } from "@/components/candidate/InterviewReminder";
import { PageContainer } from "@/components/app";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/jobsanytime";
import { DbCompanyLogo } from "@/components/jobsanytime/PublicJobCard";
import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { feedbackQuery, seekerReasonText, type ApplicationFeedback } from "@/lib/feedback";
import { getMyPrescreenDebrief, interviewLinkLabel, myInterviewSessions } from "@/lib/prescreen";
import { listMyApplications, withdrawApplication } from "@/lib/db/applications";
import { friendlyError } from "@/lib/db/errors";
import { toast } from "sonner";
import { applicationStep, hasDecision, replyConversation, CANDIDATE_STATUS, type ApplicationFilter } from "@/lib/candidate-workspace";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { conversationsQuery } from "@/lib/messaging";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { PAGE_SIZE, type ApplicationStatus } from "@/lib/db/types";
import { myTimelinesQuery, myApplicationViewsQuery } from "@/lib/application-stages";
import { seekerJobClosed, seekerJobStatusLabel } from "@/lib/job-status";

export const Route = createFileRoute("/candidate/applications")({
  head: () => pageHead("Applications", "Track every job you've applied to and where it stands."),
  component: ApplicationsPage,
});

export { CANDIDATE_STATUS };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function Pill({ s }: { s: ApplicationStatus }) {
  return <span data-tour="application-status" className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", CANDIDATE_STATUS[s].className)}>{CANDIDATE_STATUS[s].label}</span>;
}

/** Link to the candidate's interview for this application: Start / Continue / Done. */
function InterviewLink({ s }: { s: { id: string; status: string } | undefined }) {
  if (!s) return null;
  const label = interviewLinkLabel(s.status);
  if (label === "Done") return <p className="mt-1.5 text-xs font-medium text-muted-foreground">Interview done</p>;
  return (
    <Button asChild variant="outline" size="sm" className="mt-2 min-h-11">
      <Link to="/candidate/interview/$sessionId" params={{ sessionId: s.id }}>Finish interview</Link>
    </Button>
  );
}

/** Plain-text tips after a "Not selected" with an interview; hidden when the server has none. */
function InterviewTips({ applicationId, show, title }: { applicationId: string; show: boolean; title: string }) {
  const { session } = Route.useRouteContext();
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ["candidate", "interview-debrief", session.userId, applicationId],
    queryFn: () => getMyPrescreenDebrief(applicationId),
    enabled: show,
  });
  const d = q.data;
  if (!d || (!d.strengths.length && !d.improve.length && !d.next_time)) return null;
  return (
    <>
      <Button variant="link" className="mt-1 h-auto min-h-11 px-0" onClick={() => setOpen(true)}>Tips from your interview</Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader><SheetTitle>Tips from your interview</SheetTitle><SheetDescription>{title}</SheetDescription></SheetHeader>
          <div className="mt-6 space-y-5 text-sm">
            {d.strengths.length ? <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">What went well</p><ul className="mt-2 list-disc space-y-1 pl-4 text-foreground">{d.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div> : null}
            {d.improve.length ? <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Try next time</p><ul className="mt-2 list-disc space-y-1 pl-4 text-foreground">{d.improve.map((s, i) => <li key={i}>{s}</li>)}</ul></div> : null}
            {d.next_time ? <p className="italic text-muted-foreground">{d.next_time}</p> : null}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/** Shared "Not selected" feedback: reason sentence + note as plain text (never HTML). */
function SeekerFeedback({ f }: { f: ApplicationFeedback | undefined }) {
  if (!f) return null;
  const sentence = seekerReasonText(f.reason);
  if (!sentence && !f.note) return null;
  return (
    <div className="mt-2 max-w-md space-y-1.5 text-sm font-normal text-foreground">
      {sentence ? <p>{sentence}</p> : null}
      {f.note ? <blockquote className="whitespace-pre-line rounded-md border-l-2 border-primary/40 bg-background px-3 py-2 italic">{f.note}</blockquote> : null}
    </div>
  );
}

const SEEKER_STEPS: { status: ApplicationStatus; label: string }[] = [
  { status: "applied", label: "Applied" }, { status: "reviewed", label: "Shortlisted" }, { status: "interview", label: "Interview" }, { status: "hired", label: "Hired" },
];
const fmtShort = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** 4-step bar + "Applied Nov 3 → Shortlisted Nov 5". Not selected: reached steps grey, red end step. */
function ApplicationProgress({ applicationId, status, appliedAt, userId }: { applicationId: string; status: ApplicationStatus; appliedAt: string; userId: string }) {
  // One shared request for every card (my_application_timelines), grouped per application.
  const q = useQuery(myTimelinesQuery(userId));
  const views = useQuery(myApplicationViewsQuery(userId));
  const viewedAt = views.data?.get(applicationId);
  const reached = [...(q.data?.get(applicationId) ?? [])].filter((r) => r.status !== "not_a_fit");
  if (!reached.some((r) => r.status === "applied")) reached.unshift({ status: "applied", at: appliedAt });
  const notSelected = status === "not_a_fit";
  const step = notSelected ? -1 : applicationStep(status);
  const reachedSet = new Set(reached.map((r) => r.status));
  const steps = notSelected
    ? [...SEEKER_STEPS.filter((s) => reachedSet.has(s.status)), { status: "not_a_fit" as const, label: "Not selected" }]
    : SEEKER_STEPS;
  return (
    <div data-tour="application-timeline" className="my-4">
      <ol aria-label="Application progress" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) => {
          const tone = notSelected
            ? s.status === "not_a_fit" ? "border-destructive font-semibold text-destructive" : "border-muted-foreground/40 text-muted-foreground"
            : i <= step ? "border-primary font-semibold text-ink" : "border-border text-muted-foreground";
          return <li key={s.status} className={cn("min-w-0 border-t-2 pt-2 text-center text-[11px]", tone)} aria-current={(notSelected ? s.status === "not_a_fit" : i === step) ? "step" : undefined}>{s.label}</li>;
        })}
      </ol>
      <p className="mt-2 text-xs text-muted-foreground">{[
        ...reached.map((r) => ({ text: `${CANDIDATE_STATUS[r.status].label} ${fmtShort(r.at)}`, at: r.at })),
        ...(viewedAt ? [{ text: `Viewed by employer ${fmtShort(viewedAt)}`, at: viewedAt }] : []),
      ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).map((x) => x.text).join(" → ")}</p>
      {!viewedAt && step === 0 && !notSelected ? <p className="mt-1 text-xs text-muted-foreground">Not viewed by the employer yet.</p> : null}
    </div>
  );
}

function ApplicationsPage() {
  const { session } = Route.useRouteContext();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<ApplicationFilter>("all");
  const [withdrawing, setWithdrawing] = useState<{ id: string; title: string } | null>(null);
  const qc = useQueryClient();
  const chats = useQuery(conversationsQuery(session.userId));
  const withdraw = useMutation({ mutationFn: withdrawApplication, onSuccess: async () => { setWithdrawing(null); toast.success("Application withdrawn"); await qc.invalidateQueries({ queryKey: ["candidate"] }); }, onError: e => toast.error(e instanceof Error ? e.message : "Please try again.") });
  const q = useQuery({
    queryKey: ["candidate", "applications", session.userId, page, filter],
    queryFn: () => listMyApplications(page, filter),
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
  });
  const rows = q.data?.rows ?? [];
  const total = q.data?.total ?? 0;
  const fbQ = useQuery(feedbackQuery(session.userId, rows.filter((a) => a.status === "not_a_fit").map((a) => a.id)));
  const fbFor = (id: string) => fbQ.data?.find((f) => f.application_id === id);
  const ivQ = useQuery({ queryKey: ["candidate", "interview-sessions", session.userId], queryFn: () => myInterviewSessions(session.userId) });
  const ivFor = (id: string) => ivQ.data?.find((s) => s.application_id === id);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const allClosed = filter === "all" && total > 0 && rows.length === total && rows.every(a => seekerJobClosed(a.job?.status));

  return (
    <PageContainer size="default">
      <PageHeader title="Applications" description="Status updates as soon as the employer changes it." />

      <InterviewReminder userId={session.userId} />
      <div role="tablist" aria-label="Application filters" className="flex gap-1 border-b border-border">{(["all", "active", "closed"] as const).map(value => <button key={value} role="tab" aria-selected={filter === value} className={cn("-mb-px min-h-11 border-b-2 px-4 text-sm font-medium capitalize", filter === value ? "border-primary text-ink" : "border-transparent text-muted-foreground hover:text-ink")} onClick={() => { setFilter(value); setPage(1); }}>{value}{filter === value && q.data ? <span className="nums ml-1.5 rounded-full bg-muted px-1.5 text-xs">{q.data.total}</span> : null}</button>)}</div>
      {allClosed ? <p role="status" className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-ink">Your {total} {total === 1 ? "application is" : "applications are"} on jobs that have closed</p> : null}
      {q.isLoading ? <TableSkeleton rows={4} /> : q.isError ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(q.error)}</p>
      ) : !rows.length ? (
        <EmptyState icon={Briefcase} title={filter === "all" ? "No applications yet" : `No ${filter} applications`} description="When you apply to a job, it shows up here with its live status."
          action={<Button asChild><Link to="/jobs">Find jobs</Link></Button>} />
      ) : (
        <>
          <ul className="space-y-4">
            {rows.map(a => {
              const chat = a.job ? replyConversation(chats.data ?? [], a.job.id, a.id) : undefined;
              return <li key={a.id} className="min-w-0 rounded-lg border border-border bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-start gap-3"><DbCompanyLogo name={employerName(a.job)} url={jobEmployer(a.job).logoUrl} /><div className="min-w-0 flex-1"><h2 className="break-words font-semibold text-ink">{a.job?.title ?? "Job removed"}</h2><p className="break-words text-sm text-muted-foreground">{a.job ? employerName(a.job) : null}{[a.job?.city, a.job?.state].filter(Boolean).length ? ` · ${[a.job?.city, a.job?.state].filter(Boolean).join(", ")}` : ""}</p><p className="mt-1 text-xs text-muted-foreground">Applied {fmt(a.created_at)}{a.job && seekerJobStatusLabel(a.job.status) ? ` · ${seekerJobStatusLabel(a.job.status)}` : ""}</p></div><Pill s={a.status} /></div>
<ApplicationProgress applicationId={a.id} status={a.status} appliedAt={a.created_at} userId={session.userId} />
                <InterviewLink s={ivFor(a.id)} />
                {a.status === "not_a_fit" ? <><SeekerFeedback f={fbFor(a.id)} /><InterviewTips applicationId={a.id} show={!!ivFor(a.id)} title={a.job?.title ?? "Your application"} /></> : null}
                <div className="mt-4 flex flex-wrap gap-2">{a.job ? <Button asChild variant="outline" className="min-h-11"><Link preload={false} to="/jobs/$slug" params={{ slug: a.job.slug }}>View job</Link></Button> : null}{chat ? <Button asChild variant="outline" className="min-h-11"><Link to="/candidate/messages" search={{ c: chat.id }}>Message</Link></Button> : null}{!hasDecision(a.status) ? <DropdownMenu><DropdownMenuTrigger asChild><Button data-tour="application-withdraw" variant="ghost" size="icon" className="ml-auto size-11" aria-label={`More actions for ${a.job?.title ?? "this application"}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem className="text-destructive" onSelect={() => setWithdrawing({ id: a.id, title: a.job?.title ?? "this job" })}>Withdraw application</DropdownMenuItem></DropdownMenuContent></DropdownMenu> : null}</div>
              </li>;
            })}
          </ul>
          {pages > 1 ? (
            <div className="flex items-center justify-between text-sm">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="nums text-muted-foreground">Page {page} of {pages}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          ) : null}
        </>
      )}
      <AlertDialog open={!!withdrawing} onOpenChange={open => { if (!open && !withdraw.isPending) setWithdrawing(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Withdraw your application?</AlertDialogTitle><AlertDialogDescription>Your application for {withdrawing?.title} will be removed. This can't be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel className="min-h-11" disabled={withdraw.isPending}>Keep application</AlertDialogCancel><Button variant="destructive" className="min-h-11" loading={withdraw.isPending} onClick={() => withdrawing && withdraw.mutate(withdrawing.id)}>Withdraw</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </PageContainer>
  );
}
