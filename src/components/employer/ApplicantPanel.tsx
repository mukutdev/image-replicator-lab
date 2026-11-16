import { ApplicantAvatar } from "@/components/employer/ApplicantAvatar";
import { ReferredByChip } from "@/components/jobsanytime/ReferralBonus";
import { applicantName as displayName } from "@/lib/applicant-name";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Copy, Mail, MapPin, MessageSquare, Phone } from "lucide-react";
import { toast } from "sonner";
import { ResumeViewer } from "@/components/employer/ResumeViewer";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { setApplicationStatus, type EmployerApplicant } from "@/lib/db/applications";
import { startConversation } from "@/lib/messaging";
import { getCandidateProfileForEmployer } from "@/lib/db/profiles";
import { friendlyError } from "@/lib/db/errors";
import type { ApplicationStatus } from "@/lib/db/types";
import { APPLICATION_STATUS_CLASS, EMPLOYER_STATUS_LABEL, NEXT_STEP, statusConfirmCopy } from "@/lib/employer-jobs";
import { StatusConfirmDialog } from "@/components/employer/StatusConfirmDialog";
import { TimeAgo } from "@/components/ui/time-ago";
import { cn } from "@/lib/utils";
import { NotFitDialog } from "@/components/employer/NotFitDialog";
import { feedbackQuery, reasonLabel } from "@/lib/feedback";
import { applicantInterviewText, getApplicantInterview, getJobPrescreen } from "@/lib/prescreen";

/** The main pipeline, in order. Not a fit sits outside it. */
const STEPS: ApplicationStatus[] = ["applied", "reviewed", "interview", "hired"];

interface Props {
  /** The visible (filtered) list, in display order — Prev/Next move through it. */
  applicants: EmployerApplicant[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
  onViewed?: (id: string) => void;
}

export function ApplicantPanel({ applicants, currentId, onSelect, onClose, onViewed }: Props) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const index = currentId ? applicants.findIndex((a) => a.application_id === currentId) : -1;
  const current = applicants[index] ?? null;
  const [confirm, setConfirm] = useState<ApplicationStatus | null>(null);
  const [notFitId, setNotFitId] = useState<string | null>(null);
  const fbQ = useQuery(feedbackQuery("employer", current ? [current.application_id] : []));
  const feedback = current ? fbQ.data?.find((f) => f.application_id === current.application_id) : undefined;
  const ivQ = useQuery({
    queryKey: ["employer", "applicant-interview", current?.application_id],
    queryFn: () => getApplicantInterview(current!.application_id),
    enabled: !!current,
  });
  const interview = ivQ.data ?? null;
  const modeQ = useQuery({
    queryKey: ["employer", "prescreen-mode", current?.job_id],
    queryFn: () => getJobPrescreen(current!.job_id),
    enabled: !!current && ivQ.isSuccess && !ivQ.data,
    staleTime: 60_000,
  });

  const m = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ApplicationStatus }) => setApplicationStatus(id, status),
    onSuccess: (_d, { status }) => {
      toast.success(`Moved to ${EMPLOYER_STATUS_LABEL[status]}`);
      void qc.invalidateQueries({ queryKey: ["employer"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const message = useMutation({
    mutationFn: () => startConversation(current!.candidate_id, current!.job_id),
    onSuccess: (id) => void navigate({ to: "/employer/messages", search: { c: id } }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "That didn't go through. Check your connection and try again."),
  });

  // Viewing is separate from the candidate's application status.
  useEffect(() => {
    if (current?.application_id) onViewed?.(current.application_id);
  }, [current?.application_id, onViewed]);

  // ← → move through the list without closing the panel.
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const previous = applicants[index - 1];
      const next = applicants[index + 1];
      if (e.key === "ArrowLeft" && previous) onSelect(previous.application_id);
      if (e.key === "ArrowRight" && next) onSelect(next.application_id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, index, applicants, onSelect]);

  const pick = (s: ApplicationStatus) => {
    if (!current || s === current.status || m.isPending) return;
    if (s === "not_a_fit") setNotFitId(current.application_id);
    else if (statusConfirmCopy(s, "")) setConfirm(s);
    else m.mutate({ id: current.application_id, status: s });
  };

  const copyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      toast.success("Email copied");
    } catch {
      toast.error("Couldn't copy the email.");
    }
  };

  const shownStatus = m.isPending && m.variables?.id === current?.application_id ? m.variables.status : current?.status;

  return (
    <>
      <Sheet open={!!current} onOpenChange={(v) => !v && onClose()}>
        <SheetContent
          className="w-full overflow-y-auto sm:max-w-3xl lg:max-w-4xl"
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          {current ? (
            <>
              <SheetHeader className="text-left">
                <div className="flex items-center justify-between gap-3 pr-8">
                  <SheetTitle className="flex min-w-0 items-center gap-3">
                    <ApplicantAvatar name={current.candidate_name} seed={current.candidate_id} />
                    <span className="min-w-0 truncate">{displayName(current.candidate_name)}</span>
                    {shownStatus ? <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", APPLICATION_STATUS_CLASS[shownStatus])}>{EMPLOYER_STATUS_LABEL[shownStatus]}</span> : null}
                  </SheetTitle>
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {shownStatus && NEXT_STEP[shownStatus] ? <Button size="sm" disabled={m.isPending} onClick={() => pick(NEXT_STEP[shownStatus]!.to)}>{NEXT_STEP[shownStatus]!.label}</Button> : null}
                    <Button variant="outline" size="sm" disabled={message.isPending} onClick={() => message.mutate()}>
                      <MessageSquare className="size-4" />Message
                    </Button>
                    <Button variant="outline" size="icon" aria-label="Previous applicant" disabled={index <= 0} onClick={() => { const a = applicants[index - 1]; if (a) onSelect(a.application_id); }}>
                      <ChevronLeft className="size-4" />
                    </Button>
                    <span className="nums px-1 text-xs text-muted-foreground">{index + 1} of {applicants.length}</span>
                    <Button variant="outline" size="icon" aria-label="Next applicant" disabled={index >= applicants.length - 1} onClick={() => { const a = applicants[index + 1]; if (a) onSelect(a.application_id); }}>
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
                <SheetDescription>
                  Applied <TimeAgo iso={current.applied_at} /> to{" "}
                  <Link to="/jobs/$slug" params={{ slug: current.job_slug }} className="font-medium text-primary hover:underline">{current.job_title}</Link>
                </SheetDescription>
              </SheetHeader>

              <div className="grid gap-6 px-4 pb-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                {/* Left: details + status */}
                <div className="min-w-0 space-y-4">
                  {current.headline ? <p className="text-sm text-muted-foreground">{current.headline}</p> : null}
                  <ReferredByChip name={current.referred_by_name} bonus={current.referral_bonus} flagged={current.referral_flagged} />
                  <dl className="space-y-2 text-sm">
                    {current.candidate_email ? (
                      <div className="flex items-center gap-2">
                        <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <a href={`mailto:${current.candidate_email}`} className="truncate text-primary hover:underline">{current.candidate_email}</a>
                        <Button variant="ghost" size="icon" aria-label="Copy email" onClick={() => { if (current.candidate_email) void copyEmail(current.candidate_email); }}>
                          <Copy className="size-3.5" />
                        </Button>
                      </div>
                    ) : null}
                    {current.candidate_phone ? (
                      <div className="flex items-center gap-2">
                        <Phone className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <a href={`tel:${current.candidate_phone}`} className="text-primary hover:underline">{current.candidate_phone}</a>
                      </div>
                    ) : null}
                    {!current.candidate_email && !current.candidate_phone ? (
                      <div className="rounded-lg bg-background p-3">
                        <p className="text-xs text-muted-foreground">Contact details are private — use Message at the top to reach them on JobsAnytime.</p>
                      </div>
                    ) : null}
                    {current.city || current.state ? (
                      <div className="flex items-center gap-2 text-foreground">
                        <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        {[current.city, current.state].filter(Boolean).join(", ")}
                      </div>
                    ) : null}
                  </dl>
                  {current.note ? (
                    <div className="rounded-lg bg-background p-3 text-sm">
                      <p className="font-medium text-ink">Note from the job seeker</p>
                      <p className="mt-1 whitespace-pre-line text-foreground">{current.note}</p>
                    </div>
                  ) : null}
                  {interview ? (
                    <div className="rounded-lg bg-background p-3 text-sm">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Screening result</p>
                      {(() => {
                        const t = applicantInterviewText(interview.status);
                        return t.ready ? (
                          <Link to="/employer/prescreening/$jobId" params={{ jobId: current.job_id }} search={{ tab: "results", session: interview.id }} className="mt-0.5 inline-block font-medium text-primary hover:underline">{t.text}</Link>
                        ) : (
                          <p className="mt-0.5 text-muted-foreground">{t.text}</p>
                        );
                      })()}
                    </div>
                  ) : modeQ.data?.mode === "off" ? (
                    <Link to="/employer/prescreening/$jobId" params={{ jobId: current.job_id }} className="inline-block text-sm font-medium text-primary hover:underline">Add screening questions</Link>
                  ) : null}

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
                    <ol className="mt-2 flex flex-wrap items-center gap-1" aria-label="Application status">
                      {STEPS.map((s, i) => {
                        const at = shownStatus ? STEPS.indexOf(shownStatus) : -1;
                        const done = at >= 0 && i < at;
                        const here = shownStatus === s;
                        return (
                          <li key={s} className="flex items-center gap-1">
                            {i > 0 ? <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden /> : null}
                            <Button variant="ghost" type="button" disabled={m.isPending} aria-current={here ? "step" : undefined} onClick={() => pick(s)}
                              className={cn("h-auto inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-60",
                                here ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground" : done ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground hover:text-ink")}>
                              {done || here ? <Check className="size-3" aria-hidden /> : null}
                              {EMPLOYER_STATUS_LABEL[s]}
                            </Button>
                          </li>
                        );
                      })}
                    </ol>
                    {shownStatus === "not_a_fit" ? (
                      <p className="mt-2 text-sm font-semibold text-destructive">Marked Not a fit</p>
                    ) : (
                      <Button variant="link" type="button" className="mt-1 h-auto p-0 text-sm text-destructive" disabled={m.isPending} onClick={() => pick("not_a_fit")}>Not a fit</Button>
                    )}
                    {shownStatus && NEXT_STEP[shownStatus] ? (
                      <div className="mt-3 rounded-lg bg-background p-3">
                        <Button size="sm" disabled={m.isPending} onClick={() => pick(NEXT_STEP[shownStatus]!.to)}>{NEXT_STEP[shownStatus]!.label}</Button>
                        <p className="mt-1.5 text-xs text-muted-foreground">{NEXT_STEP[shownStatus]!.explain}</p>
                      </div>
                    ) : null}
                    {feedback ? (
                      <div className="mt-3 rounded-lg bg-background p-3 text-sm">
                        <p className="font-medium text-ink">Not a fit: {reasonLabel(feedback.reason)}</p>
                        {feedback.note ? <p className="mt-1 whitespace-pre-line text-foreground">{feedback.note}</p> : null}
                        <p className="mt-1 text-xs text-muted-foreground">{feedback.shared ? "Shared with job seeker" : "Private"}</p>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Right: parsed profile + resume, always open */}
                <div className="min-w-0 space-y-5">
                  <ParsedProfile key={`profile-${current.application_id}`} candidateId={current.candidate_id} />
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Resume</p>
                    <ResumeViewer key={current.application_id} path={current.resume_path} name={displayName(current.candidate_name)} />
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <NotFitDialog applicationId={notFitId} candidateName={current?.candidate_name} onClose={() => setNotFitId(null)} />

      <StatusConfirmDialog
        request={confirm && current ? { status: confirm, name: displayName(current.candidate_name), referred_by_name: current.referred_by_name, referral_bonus: current.referral_bonus } : null}
        pending={m.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { if (current && confirm) m.mutate({ id: current.application_id, status: confirm }); setConfirm(null); }}
      />
    </>
  );
}

type ParsedRow = {
  title?: string; company?: string; location?: string; start?: string; end?: string;
  school?: string; degree?: string; year?: string;
};

/** What the seeker's parsed profile holds — shown above the resume download. Empty sections are hidden. */
function ParsedProfile({ candidateId }: { candidateId: string }) {
  const q = useQuery({
    queryKey: ["employer", "applicant-profile", candidateId],
    queryFn: () => getCandidateProfileForEmployer(candidateId),
    staleTime: 60_000,
  });
  const p = q.data;
  if (!p) return null;
  const experience = (p.experience ?? []) as ParsedRow[];
  const education = (p.education ?? []) as ParsedRow[];
  const hasAny =
    p.summary || p.years_experience != null || p.skills?.length || p.job_titles?.length ||
    experience.length || education.length || p.languages?.length || p.certifications?.length;
  if (!hasAny) return null;

  const shownSkills = (p.skills ?? []).slice(0, 12);
  const moreSkills = (p.skills?.length ?? 0) - shownSkills.length;

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Profile</p>
      {p.summary ? <p className="text-sm text-foreground">{p.summary}</p> : null}
      {p.years_experience != null ? <p className="text-sm font-medium text-ink nums">{p.years_experience} yrs experience</p> : null}
      {shownSkills.length ? (
        <div className="flex flex-wrap gap-1.5">
          {shownSkills.map((s) => (
            <span key={s} className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-medium text-ink">{s}</span>
          ))}
          {moreSkills > 0 ? <span className="rounded-full px-2.5 py-0.5 text-xs text-muted-foreground">+{moreSkills} more</span> : null}
        </div>
      ) : null}
      {experience.length ? (
        <ul className="space-y-1 text-sm text-foreground">
          {experience.map((r, i) => (
            <li key={i}>
              <span className="font-medium text-ink">{r.title}</span>
              {r.company ? ` · ${r.company}` : ""}
              {r.start || r.end ? ` · ${[r.start, r.end].filter(Boolean).join("–")}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      {education.length ? (
        <ul className="space-y-1 text-sm text-foreground">
          {education.map((r, i) => (
            <li key={i}>{[r.degree, r.school].filter(Boolean).join(", ")}{r.year ? ` (${r.year})` : ""}</li>
          ))}
        </ul>
      ) : null}
      {p.languages?.length ? <p className="text-sm text-muted-foreground">Languages: {p.languages.join(", ")}</p> : null}
    </div>
  );
}
