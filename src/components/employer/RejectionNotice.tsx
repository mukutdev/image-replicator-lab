import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
export function RejectionNotice({ reason, paid, onEdit }: { reason: string | null; paid: boolean; onEdit: () => void }) {
  return <div role="alert" className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
    <p className="flex items-center gap-2 font-semibold text-destructive"><AlertTriangle className="size-4 shrink-0" />Closed — needs changes before resubmitting</p>
    <p className="whitespace-pre-wrap break-words text-foreground">{reason || "Please review and update this job before resubmitting."}</p>
    {paid ? <p className="text-muted-foreground">Your payment is kept: no need to pay again.</p> : null}
    <Button type="button" size="sm" variant="outline" onClick={onEdit}>Edit &amp; resubmit</Button>
  </div>;
}