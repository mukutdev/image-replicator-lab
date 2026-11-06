import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Mic, Video } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/jobsanytime";
import { NotFitDialog } from "@/components/employer/NotFitDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { cn } from "@/lib/utils";
import { startConversation } from "@/lib/messaging";
import {
  applicantInterviewText,
  getInterviewMediaUrl,
  prescreenResultsQuery,
  resultStatusChip,
  RATING_CHIP,
  scorecardCounts,
  sortResults,
  type PrescreenResult,
} from "@/lib/prescreen";

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

function ModeIcon({ mode, media }: { mode: string; media: string | null }) {
  if (mode === "written") return <FileText className="size-4 text-muted-foreground" aria-label="Written" />;
  return media === "video" ? <Video className="size-4 text-muted-foreground" aria-label="Video" /> : <Mic className="size-4 text-muted-foreground" aria-label="Voice" />;
}

/** One recorded or written answer; the signed URL is created only when the detail is open. */
function AnswerMedia({ path, kind }: { path: string; kind: "voice" | "video" }) {
  const q = useQuery({ queryKey: ["interview-media", path], queryFn: () => getInterviewMediaUrl(path), staleTime: 9 * 60_000 });
  if (q.isLoading) return <Skeleton className="h-10 w-full" />;
  if (q.isError || !q.data) return <p role="alert" className="text-xs text-destructive">Couldn't load the recording.</p>;
  return kind === "video" ? (
    <video src={q.data} controls playsInline className="w-full rounded-lg border border-border" />
  ) : (
    <audio src={q.data} controls className="w-full" />
  );
}

function AnswerBlock({ answer, kind, followUp }: { answer: PrescreenResult["answers"][number]; kind: "voice" | "video"; followUp?: boolean }) {
  const [showTranscript, setShowTranscript] = useState(false);
  return (
    <div className={cn("space-y-2", followUp && "ml-4 border-l-2 border-border pl-4")}>
      <p className="text-sm font-semibold text-ink">{followUp ? "Follow-up: " : ""}{answer.prompt}</p>
      {answer.media_path ? <AnswerMedia path={answer.media_path} kind={kind} /> : null}
      {answer.written_text ? <p className="whitespace-pre-line rounded-lg bg-background p-3 text-sm text-foreground">{answer.written_text}</p> : null}
      {answer.transcript ? (
        <div>
          <Button variant="ghost" size="sm" className="px-0 text-xs" onClick={() => setShowTranscript((v) => !v)}>
            {showTranscript ? "Hide transcript" : "Transcript"}
          </Button>
          {showTranscript ? <p className="whitespace-pre-line rounded-lg bg-background p-3 text-sm text-foreground">{answer.transcript}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** The Results tab: interview list, detail sheet, and side-by-side compare. */
export function PrescreenResults({ jobId, userId, openSessionId }: { jobId: string; userId: string; openSessionId?: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const q = useQuery({
    ...prescreenResultsQuery(userId, jobId),
    refetchInterval: (query) => (query.state.data?.some((r) => r.status === "submitted") ? 15_000 : false),
  });
  const rows = useMemo(() => sortResults(q.data ?? []), [q.data]);
  const [openId, setOpenId] = useState<string | null>(openSessionId ?? null);
  const [selected, setSelected] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [notFit, setNotFit] = useState<PrescreenResult | null>(null);

  const current = rows.find((r) => r.session_id === openId) ?? null;

  const message = useMutation({
    mutationFn: (r: PrescreenResult) => startConversation(r.candidate_id, jobId),
    onSuccess: (id) => void navigate({ to: "/employer/messages", search: { c: id } }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  const toggle = (sessionId: string, on: boolean) => {
    setSelected((s) => {
      if (on) return s.length >= 3 || s.includes(sessionId) ? s : [...s, sessionId];
      return s.filter((id) => id !== sessionId);
    });
  };

  if (q.isLoading) return <div className="py-6"><TableSkeleton rows={3} /></div>;
  if (q.isError) return <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">Interview results couldn't be loaded. Please try again.</p>;
  if (!rows.length) {
    return <div className="py-6"><EmptyState icon={Mic} title="No interviews yet" description="Applicants get an invite as soon as they apply." /></div>;
  }

  const ready = rows.filter((r) => r.status === "processed");
  const compareRows = rows.filter((r) => selected.includes(r.session_id));

  if (comparing && compareRows.length >= 2) {
    const requirements = [...new Set(compareRows.flatMap((r) => r.scorecard.map((e) => e.requirement)))];
    return (
      <div className="space-y-4 py-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Compare {compareRows.length} interviews</h2>
          <Button variant="outline" size="sm" onClick={() => setComparing(false)}>Back to list</Button>
        </div>
        <div className={cn("grid gap-4", compareRows.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
          {compareRows.map((r) => (
            <div key={r.session_id} className="space-y-3 rounded-xl border border-border bg-surface p-4">
              <p className="font-semibold text-ink">{r.candidate_name}</p>
              {requirements.map((req) => {
                const entry = r.scorecard.find((e) => e.requirement === req);
                const chip = entry ? RATING_CHIP[entry.rating] : null;
                return (
                  <div key={req} className="border-t border-border pt-2">
                    <p className="text-xs font-semibold text-ink">{req}</p>
                    {entry && chip ? (
                      <>
                        <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold", chip.className)}>{chip.label}</span>
                        {entry.evidence ? <p className="mt-1 text-xs italic text-muted-foreground">“{entry.evidence}”</p> : null}
                      </>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">–</p>
                    )}
                  </div>
                );
              })}
              {r.summary ? (
                <div className="border-t border-border pt-2">
                  <p className="text-xs font-semibold text-ink">Summary</p>
                  <p className="mt-1 text-xs text-foreground">{r.summary}</p>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-6">
      {ready.length >= 2 ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
          <p className="text-xs text-muted-foreground">Tick 2 or 3 ready interviews to compare them side by side.</p>
          <Button size="sm" disabled={selected.length < 2} onClick={() => setComparing(true)}>Compare{selected.length ? ` (${selected.length})` : ""}</Button>
        </div>
      ) : null}

      <ul className="space-y-3">
        {rows.map((r) => {
          const chip = resultStatusChip(r.status);
          const mini = r.status === "processed" ? scorecardCounts(r.scorecard) : "";
          const selectable = r.status === "processed";
          return (
            <li key={r.session_id} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4">
              {selectable ? (
                <Checkbox
                  aria-label={`Select ${r.candidate_name} for compare`}
                  checked={selected.includes(r.session_id)}
                  disabled={!selected.includes(r.session_id) && selected.length >= 3}
                  onCheckedChange={(v) => toggle(r.session_id, v === true)}
                />
              ) : null}
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpenId(r.session_id)}>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{r.candidate_name}</span>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", chip.className)}>{chip.label}</span>
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <ModeIcon mode={r.mode} media={r.media} />
                  {r.submitted_at ? <span className="nums">{fmtDate(r.submitted_at)}</span> : null}
                  {mini ? <span className="nums">{mini}</span> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Sheet open={!!current} onOpenChange={(v) => !v && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          {current ? (
            <>
              <SheetHeader className="text-left">
                <SheetTitle>{current.candidate_name}</SheetTitle>
                <SheetDescription className="flex items-center gap-2">
                  <ModeIcon mode={current.mode} media={current.media} />
                  {current.submitted_at ? fmtDate(current.submitted_at) : "Not submitted yet"}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-5 px-4 pb-6">
                <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                  AI summaries help you review faster. Please listen to the answers and make your own decision.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link to="/employer/applicants" search={{ app: current.application_id }}>Open applicant</Link>
                  </Button>
                  <Button variant="outline" size="sm" disabled={message.isPending} onClick={() => message.mutate(current)}>Message</Button>
                  <Button variant="outline" size="sm" onClick={() => setNotFit(current)}>Not a fit</Button>
                </div>
                {current.summary ? (
                  <div>
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Summary</p>
                    <p className="text-sm text-foreground">{current.summary}</p>
                  </div>
                ) : null}
                {current.scorecard.length ? (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Scorecard</p>
                    <div className="overflow-hidden rounded-xl border border-border">
                      <table className="w-full text-left text-sm">
                        <tbody className="divide-y divide-border">
                          {current.scorecard.map((e, i) => {
                            const chip = RATING_CHIP[e.rating];
                            return (
                              <tr key={i}>
                                <td className="px-3 py-2 font-medium text-ink">{e.requirement}</td>
                                <td className="px-3 py-2"><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", chip.className)}>{chip.label}</span></td>
                                <td className="px-3 py-2 text-xs italic text-muted-foreground">{e.evidence ? `“${e.evidence}”` : ""}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
                {current.answers.length ? (
                  <div className="space-y-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Answers</p>
                    {current.answers.filter((a) => !a.follow_up_of).map((a) => (
                      <div key={a.id} className="space-y-3">
                        <AnswerBlock answer={a} kind={current.media === "video" ? "video" : "voice"} />
                        {current.answers.filter((f) => f.follow_up_of === a.id).map((f) => (
                          <AnswerBlock key={f.id} answer={f} kind={current.media === "video" ? "video" : "voice"} followUp />
                        ))}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <NotFitDialog
        applicationId={notFit?.application_id ?? null}
        candidateName={notFit?.candidate_name}
        onClose={() => { setNotFit(null); void qc.invalidateQueries({ queryKey: ["employer"] }); }}
      />
    </div>
  );
}

export { applicantInterviewText };
