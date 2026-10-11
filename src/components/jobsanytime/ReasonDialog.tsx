import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const durations = ["7 days", "30 days", "Permanent"] as const;
export type Duration = (typeof durations)[number];

export interface ReasonRequest {
  title: string;
  description?: string | undefined;
  confirmLabel: string;
  withDuration?: boolean | undefined;
  destructive?: boolean | undefined;
  onConfirm: (reason: string, duration?: Duration) => void;
}

/** Asks for a reason (and optional suspension length) before a moderation action. */
export function ReasonDialog({ request, onClose }: { request: ReasonRequest | null; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState<Duration>("7 days");
  const [touched, setTouched] = useState(false);
  useEffect(() => { setReason(""); setDuration("7 days"); setTouched(false); }, [request]);
  const empty = !reason.trim();

  return (
    <Dialog open={!!request} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        {request ? (
          <>
            <DialogHeader>
              <DialogTitle>{request.title}</DialogTitle>
              {request.description ? <DialogDescription>{request.description}</DialogDescription> : null}
            </DialogHeader>
            {request.withDuration ? (
              <div className="space-y-1.5">
                <Label>Duration</Label>
                <div className="grid grid-cols-3 gap-2">
                  {durations.map((d) => (
                    <button key={d} type="button" aria-pressed={duration === d} onClick={() => setDuration(d)}
                      className={cn("rounded-lg border px-2 py-2 text-sm font-medium", duration === d ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:text-ink")}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="reason">Reason</Label>
              <Textarea id="reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain why. This is saved in the audit log." aria-invalid={touched && empty} />
              {touched && empty ? <p className="text-xs text-destructive">Add a reason</p> : null}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button variant={request.destructive ? "destructive" : "default"} onClick={() => {
                setTouched(true);
                if (empty) return;
                request.onConfirm(reason.trim(), request.withDuration ? duration : undefined);
                onClose();
              }}>{request.confirmLabel}</Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
