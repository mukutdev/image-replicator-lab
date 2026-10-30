import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, FileText, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { currentCandidate } from "@/mocks";
import { PAUSED_MESSAGE, useSessionInfo } from "@/lib/auth";


const resumes = ["Mukut_Resume_2026.pdf", "Mukut_Resume_Sales.pdf"];

export function ApplyDialog({ open, onOpenChange, jobTitle, company, onApplied }: {
  open: boolean; onOpenChange: (v: boolean) => void; jobTitle: string; company: string; onApplied: () => void;
}) {
  const [resume, setResume] = useState(resumes[0]!);
  const [picking, setPicking] = useState(false);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const { data: session } = useSessionInfo();
  const signedIn = !!session;

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setPicking(false); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {signedIn && session.suspended ? (
          <DialogHeader>
            <DialogTitle>{PAUSED_MESSAGE}</DialogTitle>
            <DialogDescription>While your account is paused you can't apply to jobs.</DialogDescription>
          </DialogHeader>
        ) : !signedIn ? (
          <>
            <DialogHeader>
              <DialogTitle>Sign in to apply</DialogTitle>
              <DialogDescription>Create a free account or sign in to apply to {jobTitle} in one tap.</DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button asChild variant="outline"><Link to="/login" search={{ redirect: typeof window !== "undefined" ? window.location.pathname : undefined }}>Sign in</Link></Button>
              <Button asChild><Link to="/signup">Sign up free</Link></Button>
            </DialogFooter>
          </>
        ) : sent ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto size-12 text-primary" />
            <DialogTitle className="mt-4 text-xl">Application sent to {company}</DialogTitle>
            <DialogDescription className="mt-1">We'll let you know when they view it.</DialogDescription>
            <div className="mt-5 rounded-lg border border-primary/30 bg-primary/5 p-4 text-left">
              <p className="font-semibold text-ink">Stand out to employers: complete a short interview (about 10 min)</p>
              <Button asChild size="sm" className="mt-3"><Link to="/candidate/interview/$jobId" params={{ jobId: "ej_01" }}>Start interview</Link></Button>
            </div>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button asChild><Link to="/candidate/applications">View my applications</Link></Button>
              <Button asChild variant="outline"><Link to="/jobs">Back to jobs</Link></Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Apply to {jobTitle}</DialogTitle>
              <DialogDescription>{company}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your profile</p>
                <p className="mt-2 font-semibold text-ink">{currentCandidate.full_name}</p>
                <p className="text-sm text-foreground">{currentCandidate.headline}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3.5" />{currentCandidate.city}, {currentCandidate.state}</p>
              </div>
              <div className="rounded-lg border border-border bg-background p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex min-w-0 items-center gap-2 text-sm text-ink"><FileText className="size-4 shrink-0 text-primary" /><span className="truncate">{resume}</span></p>
                  <Button size="sm" variant="ghost" className="shrink-0" onClick={() => setPicking((v) => !v)}>Change resume</Button>
                </div>
                {picking ? (
                  <div role="radiogroup" className="mt-3 space-y-2">
                    {resumes.map((r) => (
                      <button key={r} type="button" role="radio" aria-checked={r === resume} onClick={() => { setResume(r); setPicking(false); }}
                        className={cn("w-full truncate rounded-md border px-3 py-2 text-left text-sm", r === resume ? "border-primary bg-primary/5 text-ink" : "border-border text-foreground")}>{r}</button>
                    ))}
                    <Link to="/candidate/resume" className="block text-xs font-medium text-primary">Upload a new resume</Link>
                  </div>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="apply-note">Note to the employer <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Textarea id="apply-note" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="A sentence about why you're a good fit" />
              </div>
            </div>
            <DialogFooter>
              <Button size="lg" className="w-full" loading={sending} loadingText="Sending application…"
                onClick={() => { setSending(true); window.setTimeout(() => { setSending(false); setSent(true); onApplied(); }, 450); }}>Apply</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
