import { applicantName } from "@/lib/applicant-name";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { startConversation } from "@/lib/messaging";
import type { MatchedCandidate } from "@/lib/matching";
import type { LiveJobOption } from "./InviteDialog";

/**
 * "Message" a candidate from search/match cards. With several live jobs the
 * employer picks one; with none the conversation starts without a job.
 * Server errors are shown as-is.
 */
export function MessageCandidateDialog({
  candidate,
  jobs,
  open,
  onClose,
}: {
  candidate: MatchedCandidate | null;
  jobs: LiveJobOption[];
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [pickedJob, setPickedJob] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reset = () => { setPickedJob(""); setError(null); };

  const start = useMutation({
    mutationFn: () => startConversation(candidate?.candidate_id ?? "", jobs.length ? pickedJob : null),
    onSuccess: (id) => {
      void qc.invalidateQueries({ queryKey: ["employer", "contact-allowance"] });
      void qc.invalidateQueries({ queryKey: ["employer", "contacted-candidates"] });
      void qc.invalidateQueries({ queryKey: ["employer", "candidate-find"] });
      reset();
      onClose();
      void navigate({ to: "/employer/messages", search: { c: id } });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "That didn't go through. Check your connection and try again."),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Message {applicantName(candidate?.display_name)}</DialogTitle>
          <DialogDescription>Start a conversation on JobsAnytime.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {jobs.length ? (
            <div className="space-y-1.5">
              <Label htmlFor="message-job">Job</Label>
              <Select value={pickedJob} onValueChange={setPickedJob}>
                <SelectTrigger id="message-job" aria-label="Choose a live job"><SelectValue placeholder="Choose one of your live jobs" /></SelectTrigger>
                <SelectContent>
                  {jobs.map((j) => <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {error ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onClose(); }}>Cancel</Button>
          <Button disabled={!candidate || (jobs.length > 0 && !pickedJob)} loading={start.isPending} loadingText="Opening…" onClick={() => start.mutate()}>Message</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
