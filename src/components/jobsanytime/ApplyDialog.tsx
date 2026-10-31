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
import { getMyCandidateProfile, getMyProfile, updateMyProfile, upsertMyCandidateProfile } from "@/lib/db/profiles";

export const myApplyProfileKey = ["candidate", "apply-profile"] as const;

const fileName = (path: string) => (path.split("/").pop() ?? "Resume").replace(/^[0-9a-f-]{36}/i, "Resume");

/** One-tap apply with the saved profile and resume. Uploads a resume here if none is saved. */
export function ApplyDialog({ open, onOpenChange, jobId, jobTitle, company, onApplied }: {
  open: boolean; onOpenChange: (v: boolean) => void; jobId: string; jobTitle: string; company: string; onApplied: () => void;
}) {
  const qc = useQueryClient();
  const { data: session } = useSessionInfo();
  const isCandidate = !!session?.roles.includes("candidate");
  const prof = useQuery({
    queryKey: myApplyProfileKey,
    queryFn: async () => ({ p: await getMyProfile(), c: await getMyCandidateProfile() }),
    enabled: open && isCandidate,
  });
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const resume = prof.data?.c?.resume_path ?? null;

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true); setErr(null);
    try {
      const path = await uploadResume(f);
      await upsertMyCandidateProfile({ resume_path: path });
      await qc.invalidateQueries({ queryKey: ["candidate"] });
    } catch (e) {
      setErr(e instanceof DbFriendlyError ? e.message : friendlyError(e));
    } finally {
      setUploading(false);
    }
  };

  const apply = useMutation({
    mutationFn: () => applyToJob(jobId, note),
    onSuccess: () => { setSent(true); toast.success(`Application sent to ${company}`); onApplied(); void qc.invalidateQueries({ queryKey: ["candidate"] }); },
    onError: (e) => {
      const msg = e instanceof DbFriendlyError ? e.message : friendlyError(e);
      setErr(msg);
      if (msg === "You've already applied to this job.") onApplied();
    },
  });

  const name = prof.data?.p?.full_name?.trim();
  const c = prof.data?.c;

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setErr(null); }}>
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
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button asChild><Link to="/candidate/applications">View my applications</Link></Button>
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
                  <p className="mt-2 font-semibold text-ink">{name || session?.email}</p>
                  {c?.headline ? <p className="text-sm text-foreground">{c.headline}</p> : null}
                  {c?.city || c?.state ? <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3.5" />{[c.city, c.state].filter(Boolean).join(", ")}</p> : null}
                </div>
                <div className="rounded-lg border border-border bg-background p-4">
                  {resume ? (
                    <div className="flex items-center justify-between gap-3">
                      <p className="flex min-w-0 items-center gap-2 text-sm text-ink"><FileText className="size-4 shrink-0 text-primary" /><span className="truncate">{fileName(resume)}</span></p>
                      <ResumeInput label="Replace" busy={uploading} onFile={onFile} />
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm text-ink">Add your resume to apply. PDF or Word (.docx), up to 5 MB.</p>
                      <div className="mt-3"><ResumeInput label="Upload resume" busy={uploading} onFile={onFile} primary /></div>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="apply-note">Note to the employer <span className="font-normal text-muted-foreground">(optional)</span></Label>
                  <Textarea id="apply-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="A sentence about why you're a good fit" />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button size="lg" className="w-full" disabled={!resume || uploading || prof.isLoading} loading={apply.isPending} loadingText="Sending application…" onClick={() => { setErr(null); apply.mutate(); }}>Apply</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ResumeInput({ label, busy, onFile, primary }: { label: string; busy: boolean; onFile: (f: File | undefined) => void; primary?: boolean }) {
  return (
    <label className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${primary ? "bg-primary text-primary-foreground" : "text-primary hover:bg-primary/5"} ${busy ? "pointer-events-none opacity-60" : ""}`}>
      <Upload className="size-4" />{busy ? "Uploading…" : label}
      <input type="file" className="sr-only" accept="application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy}
        onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );
}
