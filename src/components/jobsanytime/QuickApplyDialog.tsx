import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/site-analytics";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { AnimatedCheck } from "@/components/motion/Framer";
import { CodeInput } from "@/components/auth/CodeInput";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { HelpTip } from "./HelpTip";
import { authSession } from "@/lib/auth-session";
import { CODE_RESEND_SECONDS, codeSchema, resendSeconds } from "@/lib/email-code";
import { findInterviewSession } from "@/lib/prescreen";
import { completeQuickApply, entryForJob, QUICK_APPLY_MESSAGE, quickApplyInline, readEntries, saveEntry, sendQuickApplyCode, startQuickApply, validateResumeFile, validEmail, validFullName, FULL_NAME_ERROR } from "@/lib/quick-apply";
import { createJobAlert } from "@/lib/db/alerts";

type Step = "form" | "code" | "done";

/** Signed-out apply on the job page: form → email code → sent. The application is saved before the code is sent. */
export function QuickApplyDialog({ open, onOpenChange, jobId, jobTitle, company, usesScreening = false, onApplied, resumeSaved = false, alertTarget }: {
  alertTarget?: { categorySlug?: string | undefined; marketSlug?: string | undefined } | undefined;
  open: boolean; onOpenChange: (v: boolean) => void; jobId: string; jobTitle: string; company: string; usesScreening?: boolean; onApplied: () => void; resumeSaved?: boolean;
}) {
  const qc = useQueryClient();
  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [email, setEmail] = useState("");
  const [note, setNote] = useState(""); const [share, setShare] = useState(false); const [alertsOptIn, setAlertsOptIn] = useState(false); const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(""); const [codeErr, setCodeErr] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0); const [seconds, setSeconds] = useState(0);
  const [outcome, setOutcome] = useState<string | null>(null); const [interviewId, setInterviewId] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const lock = useRef(false);

  // Coming back to the job with a saved application goes straight to the code box.
  useEffect(() => {
    if (!open || !resumeSaved) return;
    const saved = entryForJob(readEntries(), jobId);
    if (saved) { setEmail(saved.email); setStep("code"); }
  }, [open, resumeSaved, jobId]);
  useEffect(() => { quickApplyInline.active = open && step === "code"; return () => { quickApplyInline.active = false; }; }, [open, step]);
  useEffect(() => {
    if (step !== "code") return;
    const tick = () => setSeconds(resendSeconds(resendAt)); tick();
    const t = window.setInterval(tick, 1000); return () => window.clearInterval(t);
  }, [step, resendAt]);

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    const bad = validateResumeFile(f);
    setErr(bad); setFile(bad ? null : f);
  };

  async function submit() {
    setErr(null);
    if (!name.trim()) return setErr("Enter your full name so the employer knows who you are.");
    if (!validFullName(name)) return setErr(FULL_NAME_ERROR);
    if (!validEmail(email)) return setErr("Enter a valid email address, like name@example.com.");
    if (!file) return setErr("Add your resume to apply.");
    setBusy(true);
    try {
      const { pending_id, claim } = await startQuickApply({ job_id: jobId, full_name: name.trim(), email: email.trim(), phone: phone.trim(), note: note.trim(), share_contact: share, file });
      saveEntry({ pending_id, claim, job_id: jobId, job_title: jobTitle, email: email.trim(), saved_at: Date.now() });
      setStep("code");
      try { await sendQuickApplyCode(email, name); setResendAt(Date.now() + CODE_RESEND_SECONDS * 1000); }
      catch { setCodeErr("Couldn't send the code. Please try again in a minute."); }
    } catch (e) { setErr(e instanceof Error ? e.message : "We couldn't send your application. Please try again."); }
    finally { setBusy(false); }
  }

  async function resend() {
    if (lock.current || seconds > 0) return;
    lock.current = true; setBusy(true); setCodeErr(null);
    try { await sendQuickApplyCode(email, name); setResendAt(Date.now() + CODE_RESEND_SECONDS * 1000); setCode(""); }
    catch { setCodeErr("Couldn't send the code. Please try again in a minute."); }
    finally { lock.current = false; setBusy(false); }
  }

  async function verify(token: string) {
    if (lock.current || !codeSchema.safeParse(token).success) return;
    lock.current = true; setBusy(true); setCodeErr(null);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: "email" });
      if (error || !data.session) { setCode(""); setCodeErr("That code is wrong or has expired. Try again or get a new code."); return; }
      authSession.set(data.session);
      let results;
      try { ({ results } = await completeQuickApply(email)); }
      catch (e) { setCodeErr(e instanceof Error ? e.message : "We couldn't send your application. Please try again."); return; }
      const saved = entryForJob(readEntries(), jobId);
      const mine = results.find(r => r.job_id === jobId) ?? results.find(r => r.status === "applied") ?? results[0];
      const sentHere = results.some(r => r.status === "applied");
      if (sentHere) {
        track("application_submitted", { job_id: jobId, method: "quick" }); setOutcome(null); onApplied();
        if (alertsOptIn && alertTarget) void createJobAlert(email, "daily", alertTarget).catch(() => { /* the application went through; alerts can be set up later */ });
        void import("@/lib/resume-parse").then(m => m.parseMyResume()).catch(() => { /* reading can be retried from the resume page */ });
        const appId = results.find(r => r.status === "applied")?.application_id;
        if (usesScreening && appId) void findInterviewSession(appId).then(id => { if (id) setInterviewId(id); }).catch(() => {});
      } else if (mine && QUICK_APPLY_MESSAGE[mine.status]) {
        setOutcome(QUICK_APPLY_MESSAGE[mine.status] ?? null);
        if (mine.status === "already_applied") onApplied();
      } else if (saved) { setOutcome("We couldn't send this application from this account."); }
      else setOutcome(null);
      setStep("done");
      void qc.invalidateQueries({ queryKey: ["candidate"] });
    } finally { lock.current = false; setBusy(false); }
  }

  const close = (v: boolean) => { onOpenChange(v); if (!v && step === "done") { setStep("form"); setOutcome(null); } };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {step === "done" ? (
          <div className="py-4 text-center">
            {outcome ? <>
              <DialogTitle className="text-xl">{outcome}</DialogTitle>
              <DialogDescription className="mt-1">{jobTitle} · {company}</DialogDescription>
            </> : <>
              <AnimatedCheck size={56} className="mx-auto text-primary" />
              <DialogTitle className="mt-4 text-xl">Application sent to {company}</DialogTitle>
              <DialogDescription className="mt-1">You can follow its status in My applications.</DialogDescription>
            </>}
            {interviewId ? (
              <div className="mt-5 rounded-xl border border-primary/30 bg-primary/5 p-4">
                <p className="font-semibold text-ink">Next step: a short interview</p>
                <p className="mt-1 text-sm text-muted-foreground">{company} asks every applicant a few short questions.</p>
                <Button asChild className="mt-3 w-full"><Link to="/candidate/interview/$sessionId" params={{ sessionId: interviewId }}>Start</Link></Button>
              </div>
            ) : null}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button asChild variant={interviewId ? "outline" : "default"}><Link to="/candidate/applications">View my applications</Link></Button>
              <Button variant="outline" onClick={() => close(false)}>Back to job</Button>
            </div>
          </div>
        ) : step === "code" ? (
          <>
            <DialogHeader>
              <DialogTitle>Enter your code</DialogTitle>
              <DialogDescription>We emailed a 6-digit code to <span className="break-words font-medium text-ink">{email}</span>. Enter it to send your application.</DialogDescription>
            </DialogHeader>
            <form className="space-y-4" onSubmit={e => { e.preventDefault(); void verify(code); }}>
              <CodeInput value={code} error={codeErr} disabled={busy} onChange={v => { setCode(v); setCodeErr(null); if (v.length === 6) void verify(v); }} />
              <Button type="submit" className="h-11 w-full" loading={busy} loadingText="Please wait…" disabled={code.length !== 6}>Send application</Button>
            </form>
            <Button variant="outline" className="h-11 w-full" disabled={busy || seconds > 0} onClick={() => void resend()}>{seconds > 0 ? `Resend code in ${seconds}s` : "Resend code"}</Button>
            <p className="text-xs text-muted-foreground">Only the newest code works: if you tapped Resend, use the code from the latest email. Your saved application stays here.</p>
            <p className="text-xs text-muted-foreground">Your application is saved. If the code doesn't arrive in a few minutes, check your spam folder — you can enter it any time within a day.</p>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Apply to {jobTitle}</DialogTitle>
              <DialogDescription>{company}</DialogDescription>
            </DialogHeader>
            <form id="quick-apply" className="space-y-4" onSubmit={e => { e.preventDefault(); void submit(); }}>
              <div className="space-y-1.5"><Label htmlFor="qa-name">Full name <span className="text-destructive">*</span></Label>
                <Input id="qa-name" autoComplete="name" maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" /></div>
              <div className="space-y-1.5"><Label htmlFor="qa-phone">Mobile number <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input id="qa-phone" type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={e => setPhone(e.target.value)} placeholder="732 555 0100" /></div>
              <div className="space-y-1.5"><Label htmlFor="qa-email">Email <span className="text-destructive">*</span></Label>
                <Input id="qa-email" type="email" autoComplete="email" maxLength={200} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com" /></div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-resume">Resume <span className="text-destructive">*</span></Label>
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-border bg-background p-3">
                  <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>{file ? "Replace" : "Choose file"}</Button>
                  {file ? <span className="flex min-w-0 items-center gap-1.5 text-sm text-ink"><FileText className="size-4 shrink-0 text-primary" aria-hidden /><span className="truncate">{file.name}</span></span>
                    : <label htmlFor="qa-resume" className="cursor-pointer text-xs text-muted-foreground">PDF or Word (.docx), up to 5 MB</label>}
                  <input ref={fileInput} id="qa-resume" type="file" className="sr-only" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
                </div>
              </div>
              <div className="space-y-1.5"><Label htmlFor="qa-note">Note to the employer <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Textarea id="qa-note" rows={3} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} placeholder="A sentence about why you're a good fit" /></div>
              <label className="flex items-center gap-2 text-xs text-ink">
                <Checkbox checked={share} onCheckedChange={v => setShare(v === true)} />
                Share my phone and email
                <HelpTip text="When enabled, employers you apply to can see your phone and email. Otherwise, they can reach you only through JobsAnytime." />
              </label>
              {alertTarget ? <label className="flex items-center gap-2 text-xs text-ink">
                <Checkbox checked={alertsOptIn} onCheckedChange={v => setAlertsOptIn(v === true)} />
                Email me new jobs like this
              </label> : null}
              <p className="text-xs text-muted-foreground">We create your free account so you can track applications.</p>
              {err ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{err}</p> : null}
            </form>
            <DialogFooter className="flex-col gap-2 sm:flex-col">
              {usesScreening ? <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">After you apply, this employer may ask you to do a short voice or video interview (about 10 minutes).</p> : null}
              <Button type="submit" form="quick-apply" size="lg" className="w-full" loading={busy} loadingText="Saving application…">Apply</Button>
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

