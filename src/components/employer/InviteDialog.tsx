import { applicantName } from "@/lib/applicant-name";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { INVITE_MESSAGE_MAX, inviteCandidate, type MatchedCandidate } from "@/lib/matching";

export interface LiveJobOption {
  id: string;
  title: string;
}

/**
 * Invite-to-apply dialog. With `jobId` the job is fixed (job page); otherwise
 * the employer picks one of their live jobs. Server errors are shown as-is.
 */
export function InviteDialog({
  candidate,
  jobId,
  jobs,
  open,
  onClose,
  onInvited,
}: {
  candidate: MatchedCandidate | null;
  jobId?: string;
  jobs?: LiveJobOption[];
  open: boolean;
  onClose: () => void;
  onInvited: (candidateId: string, jobId: string) => void;
}) {
  const qc = useQueryClient();
  const [pickedJob, setPickedJob] = useState<string>("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const targetJob = jobId ?? pickedJob;
  const reset = () => { setPickedJob(""); setMessage(""); setError(null); };

  const invite = useMutation({
    mutationFn: () => inviteCandidate(targetJob, candidate?.candidate_id ?? "", message),
    onSuccess: () => {
      toast.success("Invite sent");
      if (candidate) onInvited(candidate.candidate_id, targetJob);
      void qc.invalidateQueries({ queryKey: ["employer", "job-matches"] });
      void qc.invalidateQueries({ queryKey: ["employer", "candidate-search"] });
      void qc.invalidateQueries({ queryKey: ["employer", "contact-allowance"] });
      void qc.invalidateQueries({ queryKey: ["employer", "contacted-candidates"] });
      void qc.invalidateQueries({ queryKey: ["employer", "candidate-find"] });
      reset();
      onClose();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "That didn't go through. Check your connection and try again."),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite {applicantName(candidate?.display_name)} to apply</DialogTitle>
          <DialogDescription>They'll see your note and a link to the job.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {!jobId && jobs ? (
            <div className="space-y-1.5">
              <Label htmlFor="invite-job">Job</Label>
              <Select value={pickedJob} onValueChange={setPickedJob}>
                <SelectTrigger id="invite-job" aria-label="Choose a live job"><SelectValue placeholder="Choose one of your live jobs" /></SelectTrigger>
                <SelectContent>
                  {jobs.map((j) => <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="invite-message">Message</Label>
            <Textarea
              id="invite-message"
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, INVITE_MESSAGE_MAX))}
              placeholder="Add a short note (optional)"
              rows={3}
              maxLength={INVITE_MESSAGE_MAX}
            />
            <p className="nums text-right text-xs text-muted-foreground">{message.length}/{INVITE_MESSAGE_MAX}</p>
          </div>
          {error ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onClose(); }}>Cancel</Button>
          <Button disabled={!candidate || !targetJob} loading={invite.isPending} loadingText="Sending…" onClick={() => invite.mutate()}>Send invite</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
