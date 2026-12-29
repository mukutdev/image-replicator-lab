import { FULL_NAME_ERROR, validFullName } from "@/lib/quick-apply";
import { BufferedTextarea } from "@/components/jobsanytime/BufferedField";
import { track } from "@/lib/site-analytics";
import { AnimatedCheck } from "@/components/motion/Framer";
import { toast } from "sonner";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ResumeUploadBox } from "@/components/jobsanytime/ResumeUploadBox";
import { PAUSED_MESSAGE, useSessionInfo } from "@/lib/auth";
import { applyToJob } from "@/lib/db/applications";
import { DbFriendlyError, friendlyError } from "@/lib/db/errors";
import { findInterviewSession, getPublicPrescreen } from "@/lib/prescreen";
import { getMyCandidateProfile, getMyProfile, updateMyProfile, upsertMyCandidateProfile } from "@/lib/db/profiles";
import { useFormDraft } from "@/hooks/use-form-draft";
import { HelpTip } from "./HelpTip";
import { displayResumeFileName } from "@/lib/resume-file";

export const myApplyProfileKey = ["candidate", "apply-profile"] as const;

/** One-tap apply with the saved profile and resume. Uploads a resume here if none is saved. */
export function ApplyDialog({ open, onOpenChange, jobId, jobTitle, company, usesScreening = false, onApplied }: {
  open: boolean; onOpenChange: (v: boolean) => void; jobId: string; jobTitle: string; company: string; usesScreening?: boolean; onApplied: () => void;
}) {
  const qc = useQueryClient();
  const { data: session } = useSessionInfo();
  const isCandidate = !!session?.roles.includes("candidate");
  const prof = useQuery({
    queryKey: [...myApplyProfileKey, session?.userId],
    queryFn: async () => { const [p, c] = await Promise.all([getMyProfile(), getMyCandidateProfile()]); return { p, c }; },
    enabled: open && isCandidate,
  });
  const [note, setNote] = useState("");
  const noteDraft = useFormDraft({ storageKey: session ? `ja:draft:apply:${session.userId}:${jobId}` : null,
    value: { note }, enabled: open && !!session, onRestore: (v) => setNote(v.note), onReset: () => setNote(""),
  });
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [interviewSessionId, setInterviewSessionId] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null); // null = not initialized from profile yet
  const [phone, setPhone] = useState<string | null>(null);
  const [share, setShare] = useState<boolean | null>(null);
  // Starts ON (Aron Dec 5) unless the seeker already set it on their profile.
  const storedShare = prof.data?.c ? !!prof.data.c.share_contact : undefined;
  const resume = prof.data?.c?.resume_path ?? null;

  const onUploaded = async (path: string, fileName: string) => {
    await upsertMyCandidateProfile({ resume_path: path, resume_file_name: fileName });
    toast.success("Resume uploaded");
    await qc.invalidateQueries({ queryKey: ["candidate"] });
  };

  const apply = useMutation({
    mutationFn: async () => {
      const p = prof.data?.p;
      const finalName = (name ?? p?.full_name ?? "").trim();
      // Dec 28: the database needs at least 2 characters (a Google account named "K" was blocked with a vague error).
      if (finalName.length < 2) throw new DbFriendlyError("Enter your full name so the employer knows who you are.");
      // Aron #6: a name typed here must be first + last name, letters only (names already on the account are left alone).
      if (name !== null && name.trim() !== (p?.full_name ?? "").trim() && !validFullName(name)) throw new DbFriendlyError(FULL_NAME_ERROR);
      const finalPhone = (phone ?? p?.phone ?? "").trim();
      const finalShare = share ?? storedShare ?? false;
      if (finalName !== (p?.full_name ?? "") || finalPhone !== (p?.phone ?? "")) {
        await updateMyProfile({ full_name: finalName, phone: finalPhone || null });
      }
      if (finalShare !== storedShare) {
        await upsertMyCandidateProfile({ share_contact: finalShare });
      }
      return applyToJob(jobId, note);
    },
    onSuccess: (app) => {
      track("application_submitted", { job_id: jobId, method: "signed_in" }); noteDraft.clear(); setNote(""); setSent(true); toast.success(`Application sent to ${company}`); onApplied(); void qc.invalidateQueries({ queryKey: ["candidate"] });
      // If this job has an interview, offer it as the next step.
      void (async () => {
        try {
          if (!app?.id) return;
          const pre = await getPublicPrescreen(jobId);
          if (pre.mode === "off") return;
          const sessionId = await findInterviewSession(app.id);
          if (sessionId) setInterviewSessionId(sessionId);
        } catch { /* the interview prompt is optional; the link also shows on Applications */ }
      })();
    },
    onError: (e) => {
      const msg = e instanceof DbFriendlyError ? e.message : friendlyError(e);
      setErr(msg);
      if (msg === "You've already applied to this job.") onApplied();
    },
  });

  const storedName = prof.data?.p?.full_name?.trim();
  // A one-letter name (e.g. from a Google account) is not enough to apply: ask for the full name right here.
  const savedName = storedName && storedName.length >= 2 && name === null ? storedName : undefined;
  const nameValue = name ?? (storedName && storedName.length >= 2 ? storedName : "");
  const phoneValue = phone ?? prof.data?.p?.phone ?? "";
  const shareValue = share ?? storedShare ?? false;
  const c = prof.data?.c;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !sent) { if (!noteDraft.confirmClose()) return; noteDraft.saveNow(); } onOpenChange(v); if (!v) setErr(null); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {session?.suspended ? (
          <DialogHeader>
            <DialogTitle>{PAUSED_MESSAGE}</DialogTitle>
            <DialogDescription>While your account is paused you can't apply to jobs.</DialogDescription>
          </DialogHeader>
        ) : !isCandidate ? (
          <DialogHeader>
            <DialogTitle>Applying needs a job seeker account</DialogTitle>
            <DialogDescription>You're signed in with an account that isn't set up for job seeking, so you can't apply with it.</DialogDescription>
          </DialogHeader>
        ) : sent ? (
          <div className="py-4 text-center">
            <AnimatedCheck size={56} className="mx-auto text-primary" />
            <DialogTitle className="mt-4 text-xl">Application sent to {company}</DialogTitle>
            <DialogDescription className="mt-1">You can follow its status in My applications.</DialogDescription>
            {interviewSessionId ? (
              <div className="mt-5 rounded-xl border border-primary/30 bg-primary/5 p-4">
                <p className="font-semibold text-ink">Next step: a short interview</p>
                <p className="mt-1 text-sm text-muted-foreground">{company} asks every applicant a few short questions.</p>
                <Button asChild className="mt-3 w-full"><Link to="/candidate/interview/$sessionId" params={{ sessionId: interviewSessionId }}>Start</Link></Button>
              </div>
            ) : null}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button asChild variant={interviewSessionId ? "outline" : "default"}><Link to="/candidate/applications">View my applications</Link></Button>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Back to job</Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Apply to {jobTitle}</DialogTitle>
              <DialogDescription>{company}</DialogDescription>
            </DialogHeader>
            {prof.isLoading ? (
              <div className="space-y-3"><Skeleton className="h-20 w-full" /><Skeleton className="h-14 w-full" /></div>
            ) : (
              <div className="space-y-4">
                {err ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{err}</p> : null}
                <div className="rounded-lg border border-border bg-background p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your profile</p>
                    <Link to="/candidate/profile" className="text-xs font-medium text-primary">Edit</Link>
                  </div>
                  {savedName ? <p className="mt-2 font-semibold text-ink">{savedName}</p> : (
                    <div className="mt-2 space-y-1.5">
                      <Label htmlFor="apply-name">Full name <span className="text-destructive">*</span></Label>
                      <Input id="apply-name" autoComplete="name" maxLength={120} value={nameValue} onChange={(e) => setName(e.target.value)} placeholder="Your full name" />
                    </div>
                  )}
                  {c?.headline ? <p className="mt-1 text-sm text-foreground">{c.headline}</p> : null}
                  {c?.city || c?.state ? <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3.5" />{[c.city, c.state].filter(Boolean).join(", ")}</p> : null}
                  <div className="mt-3 space-y-1.5">
                    <Label htmlFor="apply-phone">Phone <span className="font-normal text-muted-foreground">(optional)</span></Label>
                    <Input id="apply-phone" type="tel" autoComplete="tel" maxLength={30} value={phoneValue} onChange={(e) => setPhone(e.target.value)} placeholder="732 555 0100" />
                    <label className="flex items-center gap-2 pt-1 text-xs text-ink">
                      <Checkbox checked={shareValue} onCheckedChange={(v) => setShare(v === true)} />
                      Share my phone and email
                      <HelpTip text="When enabled, employers you apply to can see your phone and email. Otherwise, they can reach you only through JobsAnytime." />
                    </label>
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-background p-4">
                  {resume ? (
                    <div className="space-y-3">
                      <p className="flex min-w-0 items-center gap-2 text-sm text-ink"><FileText className="size-4 shrink-0 text-primary" /><span className="truncate">{displayResumeFileName(c?.resume_file_name)}</span></p>
                      <ResumeUploadBox label="Replace" compact onUploaded={onUploaded} />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-ink">Add your resume to apply.</p>
                      <ResumeUploadBox onUploaded={onUploaded} />
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="apply-note">Note to the employer <span className="font-normal text-muted-foreground">(optional)</span></Label>
                  <BufferedTextarea id="apply-note" rows={3} maxLength={1000} value={note} onValueChange={(v) => { noteDraft.markChanged(); setNote(v); }} placeholder="A sentence about why you're a good fit" />
                  <p className="text-xs text-muted-foreground" role="status">{noteDraft.status}</p>
                </div>
              </div>
            )}
            <DialogFooter className="flex-col gap-2 sm:flex-col">
              {usesScreening ? <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">After you apply, this employer may ask you to do a short voice or video interview (about 10 minutes).</p> : null}
              <Button size="lg" className="w-full" disabled={!resume || prof.isLoading} loading={apply.isPending} loadingText="Sending application…" onClick={() => { setErr(null); apply.mutate(); }}>Apply</Button>
              <p className="text-center text-xs text-muted-foreground">
                By applying you agree to our{" "}
                <Link to="/terms" target="_blank" className="font-medium text-primary underline-offset-2 hover:underline">Terms</Link>{" "}and{" "}
                <Link to="/privacy" target="_blank" className="font-medium text-primary underline-offset-2 hover:underline">Privacy Policy</Link>.
              </p>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

