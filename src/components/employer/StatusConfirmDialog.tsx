import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { statusConfirmCopy } from "@/lib/employer-jobs";
import type { ApplicationStatus } from "@/lib/db/types";

/** Cancel + Confirm before a status move that emails the job seeker (Interview, Hired). */
export function StatusConfirmDialog({ request, pending, onCancel, onConfirm }: {
  request: { status: ApplicationStatus; name: string } | null;
  pending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const copy = request ? statusConfirmCopy(request.status, request.name) : null;
  return (
    <AlertDialog open={!!copy} onOpenChange={(v) => !v && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy?.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy?.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={(e) => { e.preventDefault(); onConfirm(); }}>
            {pending ? "Saving…" : "Confirm"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
