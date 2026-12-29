import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { REPORT_DETAILS_MAX, REPORT_REASONS, reportJob, type ReportReason } from "@/lib/job-reports";

/** "Report this job": anyone can flag a live listing; our team reviews it in Admin → Reports. */
export function ReportJobButton({ jobId, signedIn }: { jobId: string; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const reset = () => { setReason(""); setDetails(""); setEmail(""); };
  const m = useMutation({
    mutationFn: () => reportJob(jobId, reason as ReportReason, details, signedIn ? undefined : email),
    onSuccess: (r) => {
      toast.success(r.duplicate ? "Thanks, you've already reported this job. Our team will review it." : "Thanks for letting us know. Our team will review this job.");
      setOpen(false); reset();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "That didn't go through. Check your connection and try again."),
  });
  return (
    <>
      <Button type="button" variant="link" className="h-auto px-0 text-xs text-muted-foreground" onClick={() => setOpen(true)}>
        <Flag className="size-3.5" aria-hidden />Report this job
      </Button>
      <Dialog open={open} onOpenChange={(v) => { if (!m.isPending) { setOpen(v); if (!v) reset(); } }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Report this job</DialogTitle>
            <DialogDescription>Tell us what's wrong. The employer won't see who reported it.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (reason && !m.isPending) m.mutate(); }}>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-ink">What's the problem?</legend>
              <RadioGroup value={reason} onValueChange={(v) => setReason(v as ReportReason)}>
                {REPORT_REASONS.map((r) => (
                  <div key={r.value} className="flex items-center gap-2">
                    <RadioGroupItem id={`rj-${r.value}`} value={r.value} />
                    <Label htmlFor={`rj-${r.value}`} className="font-normal">{r.label}</Label>
                  </div>
                ))}
              </RadioGroup>
            </fieldset>
            <div className="space-y-1.5">
              <Label htmlFor="rj-details">More details (optional)</Label>
              <Textarea id="rj-details" rows={3} maxLength={REPORT_DETAILS_MAX} value={details} onChange={(e) => setDetails(e.target.value.slice(0, REPORT_DETAILS_MAX))} />
              <p className="nums text-right text-xs text-muted-foreground">{details.length}/{REPORT_DETAILS_MAX}</p>
            </div>
            {!signedIn ? (
              <div className="space-y-1.5">
                <Label htmlFor="rj-email">Your email (optional)</Label>
                <Input id="rj-email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <p className="text-xs text-muted-foreground">Only if you'd like us to follow up.</p>
              </div>
            ) : null}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={m.isPending} onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
              <Button type="submit" disabled={!reason || m.isPending} loading={m.isPending}>Send report</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
