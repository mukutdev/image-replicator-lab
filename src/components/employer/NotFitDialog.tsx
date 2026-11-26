import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { findFairHiringIssues } from "@/lib/fair-hiring";
import { markNotFit, NOT_FIT_NOTE_MAX, NOT_FIT_REASONS, seekerReasonText, type NotFitReason } from "@/lib/feedback";

const NOTE_WORDING = "Some wording may not be fair to include. Please edit the note before sharing it.";

const firstName = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] || "the job seeker";

/** The only way an employer sets "Not a fit": reason, optional note, optional sharing. */
export function NotFitDialog({ applicationId, candidateName, onClose, onDone }: { applicationId: string | null; candidateName?: string | null | undefined; onClose: () => void; onDone?: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState<NotFitReason | "">("");
  const [note, setNote] = useState("");
  const [share, setShare] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { if (applicationId) { setReason(""); setNote(""); setShare(false); } }, [applicationId]);

  const m = useMutation({
    mutationFn: () => markNotFit(applicationId!, reason as NotFitReason, note, share),
    onSuccess: () => {
      toast.success("Update sent");
      const id = applicationId;
      // Show "Not a fit" on the row and panel right away, then refetch the real data.
      qc.setQueriesData({ queryKey: ["employer", "applicants"] }, (old: unknown) =>
        Array.isArray(old) ? old.map((a: { application_id?: string }) => (a?.application_id === id ? { ...a, status: "not_a_fit", updated_at: new Date().toISOString() } : a)) : old);
      void qc.invalidateQueries({ queryKey: ["employer", "applicants"] });
      void qc.invalidateQueries({ queryKey: ["employer", "dashboard"] });
      void qc.invalidateQueries({ queryKey: ["employer"] });
      void qc.invalidateQueries({ queryKey: ["application-feedback"] });
      void qc.invalidateQueries({ queryKey: ["conversations"] });
      onDone?.();
      onClose();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "That didn't go through. Check your connection and try again."),
  });

  const issues = share ? findFairHiringIssues(note) : [];
  const sentence = reason ? seekerReasonText(reason) : null;

  return (
    <>
    <Dialog open={!!applicationId} onOpenChange={(v) => !v && !m.isPending && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Let {firstName(candidateName)} know</DialogTitle>
          <DialogDescription>Choose a reason. Their status will show as "Not selected".</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">Reason (required)</legend>
            <RadioGroup value={reason} onValueChange={(v) => setReason(v as NotFitReason)}>
              {(Object.keys(NOT_FIT_REASONS) as NotFitReason[]).map((r) => (
                <div key={r} className="flex items-center gap-2">
                  <RadioGroupItem id={`nf-${r}`} value={r} />
                  <Label htmlFor={`nf-${r}`} className="font-normal">{NOT_FIT_REASONS[r]}</Label>
                </div>
              ))}
            </RadioGroup>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="nf-note">Note (optional)</Label>
            <Textarea id="nf-note" rows={3} maxLength={NOT_FIT_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value.slice(0, NOT_FIT_NOTE_MAX))} />
            <div className="flex justify-between gap-3 text-xs text-muted-foreground">
              <span>Keep it about the job: skills, experience, schedule. Don't mention age, religion, family, health or similar.</span>
              <span className="nums shrink-0">{note.length}/{NOT_FIT_NOTE_MAX}</span>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox id="nf-share" checked={share} onCheckedChange={(v) => setShare(v === true)} />
              <Label htmlFor="nf-share" className="font-normal">Share the reason and note with the job seeker</Label>
            </div>
            <div className="rounded-lg border border-border bg-background p-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">What they'll see</p>
              <p className="mt-1 font-medium text-ink">Not selected</p>
              {share ? (
                <>
                  {sentence ? <p className="mt-1 text-foreground">{sentence}</p> : null}
                  {note.trim() ? <blockquote className="mt-2 whitespace-pre-line rounded-md border-l-2 border-primary/40 bg-surface px-3 py-2 italic text-foreground">{note.trim()}</blockquote> : null}
                  {!sentence && !note.trim() ? <p className="mt-1 text-muted-foreground">Pick a reason or add a note.</p> : null}
                </>
              ) : <p className="mt-1 text-muted-foreground">No reason or note is shared.</p>}
            </div>
            {issues.length ? (
              <div role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-3 text-sm text-ink">
                <p className="font-medium">{NOTE_WORDING}</p>
                <p className="mt-2 flex flex-wrap gap-1.5">{issues.map((p) => <mark key={p} className="rounded bg-warning/30 px-1.5 py-0.5 text-ink">{p}</mark>)}</p>
              </div>
            ) : null}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={m.isPending} onClick={onClose}>Cancel</Button>
          <Button disabled={!reason || m.isPending} onClick={() => setConfirming(true)}>Send update</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <AlertDialog open={confirming} onOpenChange={setConfirming}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Mark {firstName(candidateName)} as Not a fit?</AlertDialogTitle><AlertDialogDescription>This emails the candidate. Continue?</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={m.isPending}>Cancel</AlertDialogCancel><AlertDialogAction disabled={m.isPending} onClick={e => { e.preventDefault(); m.mutate(); setConfirming(false); }}>{m.isPending ? "Sending…" : "Continue"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </>
  );
}
