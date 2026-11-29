import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { agencyVerificationQuery, requestAgencyVerification } from "@/lib/package-access";

export function AgencyVerificationDialog({ userId, open, onOpenChange }: { userId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const q = useQuery(agencyVerificationQuery(userId));
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (busy) return;
    setBusy(true);
    try { await requestAgencyVerification(note); await qc.invalidateQueries({ queryKey: ["employer", "agency-verification", userId] }); toast.success("Verification requested"); onOpenChange(false); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Please try again."); }
    finally { setBusy(false); }
  };
  return <Dialog open={open} onOpenChange={v => { if (!busy) onOpenChange(v); }}><DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg"><DialogHeader><DialogTitle>Request verification</DialogTitle><DialogDescription>Agency verification</DialogDescription></DialogHeader>
    {q.data?.status === "rejected" && q.data.admin_note ? <p className="text-sm text-destructive">{q.data.admin_note}</p> : null}
    {q.error ? <p role="alert" className="text-sm text-destructive">{q.error.message}</p> : null}
    <Label htmlFor="agency-note">Tell us about your agency (website, LinkedIn or what you recruit for)</Label><Textarea id="agency-note" maxLength={500} rows={4} value={note} onChange={e => setNote(e.target.value)} /><p className="text-right text-xs text-muted-foreground">{note.length}/500</p><DialogFooter><Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</Button><Button loading={busy} onClick={() => void send()}>Request verification</Button></DialogFooter>
  </DialogContent></Dialog>;
}