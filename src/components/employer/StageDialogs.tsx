import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EMPLOYER_STATUS_LABEL } from "@/lib/employer-jobs";
import { moveApplicationBack, previousStage, reopenApplication, UNDO_HIRE_DAYS } from "@/lib/application-stages";
import type { ApplicationStatus } from "@/lib/db/types";

export type StageRequest = { kind: "back" | "undo" | "reopen"; id: string; name: string; status: ApplicationStatus };

/** Move back one stage, Undo hire (reason required) or Reopen. Server messages are shown as-is. */
export function StageDialog({ request, onClose }: { request: StageRequest | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const m = useMutation({
    mutationFn: async (r: StageRequest) => r.kind === "reopen" ? reopenApplication(r.id) : moveApplicationBack(r.id, reason),
    onSuccess: (_d, r) => {
      toast.success(r.kind === "reopen" ? `${r.name} reopened` : r.kind === "undo" ? "Hire undone" : `Moved back to ${EMPLOYER_STATUS_LABEL[previousStage(r.status) ?? "applied"]}`);
      setReason("");
      onClose();
      void qc.invalidateQueries({ queryKey: ["employer"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Please try again."),
  });
  const r = request;
  const prev = r ? previousStage(r.status) : null;
  const needsReason = r?.kind === "undo";
  const title = !r ? "" : r.kind === "reopen" ? `Reopen ${r.name}?` : r.kind === "undo" ? `Undo hire for ${r.name}?` : `Move ${r.name} back to ${EMPLOYER_STATUS_LABEL[prev ?? "applied"]}?`;
  const body = !r ? "" : r.kind === "reopen"
    ? "They go back to the stage they were at before. No email is sent, and your Not a fit note is removed."
    : r.kind === "undo"
      ? `They go back to Interview. You can undo a hire only within ${UNDO_HIRE_DAYS} days. Tell us why.`
      : "No email is sent. You can add a reason for your team.";
  return (
    <AlertDialog open={!!r} onOpenChange={(v) => { if (!v && !m.isPending) { setReason(""); onClose(); } }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        {r && r.kind !== "reopen" ? (
          <div className="space-y-1.5">
            <Label htmlFor="stage-reason">{needsReason ? "Reason" : "Reason (optional)"}</Label>
            <Textarea id="stage-reason" value={reason} maxLength={500} rows={3} onChange={(e) => setReason(e.target.value)} placeholder={needsReason ? "For example: they turned down the offer" : "For example: moved by mistake"} />
          </div>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={m.isPending}>Cancel</AlertDialogCancel>
          <Button variant={r?.kind === "reopen" ? "default" : "destructive"} disabled={!r || (needsReason && !reason.trim())} loading={m.isPending} loadingText="Saving…" onClick={() => { if (r) m.mutate(r); }}>
            {r?.kind === "reopen" ? "Reopen" : r?.kind === "undo" ? "Undo hire" : "Move back"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
