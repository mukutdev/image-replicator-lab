import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getCredits } from "@/lib/credits";
import { adminRpc } from "@/lib/admin-rpc";
import { formatCents } from "@/lib/payments";

/** Company interview-credit balance with an admin adjustment (amount → reason → confirm). */
export function AdminCredit({ userId, companyId }: { userId: string | undefined; companyId: string }) {
  const qc = useQueryClient();
  const key = ["admin", "credits", userId, companyId];
  const q = useQuery({ queryKey: key, queryFn: () => getCredits(companyId) });
  const [open, setOpen] = useState(false), [step, setStep] = useState<"form" | "confirm">("form");
  const [amount, setAmount] = useState(""), [note, setNote] = useState(""), [pending, setPending] = useState(false);
  const n = Number(amount), cents = Math.round(n * 100);
  const valid = amount.trim() !== "" && Number.isFinite(n) && cents !== 0 && note.trim().length > 0;
  const reset = (o: boolean) => { setOpen(o); if (!o) { setStep("form"); setAmount(""); setNote(""); } };
  const apply = async () => {
    setPending(true);
    try {
      const r = await adminRpc("admin_adjust_credits", { _company_id: companyId, _cents: cents, _note: note.trim() }) as { ok?: boolean; message?: string; balance_cents?: number } | null;
      if (r?.ok === false) throw new Error(r.message ?? "Could not adjust credit.");
      const fresh = await qc.fetchQuery({ queryKey: key, queryFn: () => getCredits(companyId) });
      toast.success(`Credit adjusted. New balance ${formatCents(r?.balance_cents ?? fresh.balance_cents)}`);
      reset(false);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setPending(false); }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="nums">{q.isLoading ? "Loading…" : q.isError ? <span className="text-destructive">{q.error instanceof Error ? q.error.message : "Couldn't load"}</span> : `Interview credit: ${formatCents(q.data?.balance_cents ?? 0)}`}</span>
      <Button size="sm" variant="outline" className="h-7" onClick={() => setOpen(true)}>Adjust credit</Button>
      <Dialog open={open} onOpenChange={reset}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{step === "form" ? "Adjust interview credit" : "Confirm adjustment"}</DialogTitle>
            <DialogDescription>{step === "form" ? "Use a negative amount to remove credit." : `${cents > 0 ? "Add" : "Remove"} ${formatCents(Math.abs(cents))} ${cents > 0 ? "to" : "from"} this company's credit. Reason: ${note.trim()}`}</DialogDescription>
          </DialogHeader>
          {step === "form" ? <div className="space-y-3">
            <div><Label htmlFor="adj-amount">Amount in dollars</Label><Input id="adj-amount" type="number" step="0.01" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="10.00 or -5.00" /></div>
            <div><Label htmlFor="adj-note">Reason (required)</Label><Textarea id="adj-note" maxLength={300} value={note} onChange={e => setNote(e.target.value)} /></div>
          </div> : null}
          <DialogFooter>
            {step === "form"
              ? <><Button variant="outline" onClick={() => reset(false)}>Cancel</Button><Button disabled={!valid} onClick={() => setStep("confirm")}>Continue</Button></>
              : <><Button variant="outline" disabled={pending} onClick={() => setStep("form")}>Back</Button><Button loading={pending} loadingText="Saving…" onClick={() => void apply()}>Confirm adjustment</Button></>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Admin adjustment of a company's pack posts (whole number + required reason). */
export function AdminPackPosts({ companyId }: { companyId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false), [delta, setDelta] = useState(""), [note, setNote] = useState(""), [pending, setPending] = useState(false);
  const n = Number(delta);
  const valid = /^-?\d+$/.test(delta.trim()) && n !== 0 && note.trim().length > 0;
  const reset = (o: boolean) => { setOpen(o); if (!o) { setDelta(""); setNote(""); } };
  const apply = async () => {
    setPending(true);
    try {
      const r = await adminRpc("admin_adjust_post_credits", { _company_id: companyId, _delta: n, _note: note.trim() }) as { ok?: boolean; message?: string; pack_credits?: number; balance?: number } | null;
      if (r?.ok === false) throw new Error(r.message ?? "Could not adjust pack posts.");
      const bal = r?.pack_credits ?? r?.balance;
      toast.success(typeof bal === "number" ? `Pack posts adjusted. New balance ${bal}` : "Pack posts adjusted.");
      void qc.invalidateQueries({ queryKey: ["admin"] });
      reset(false);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setPending(false); }
  };
  return (
    <>
      <Button size="sm" variant="outline" className="h-7" onClick={() => setOpen(true)}>Adjust pack posts</Button>
      <Dialog open={open} onOpenChange={reset}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust pack posts</DialogTitle>
            <DialogDescription>Use a negative number to remove posts.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label htmlFor="pack-delta">Posts</Label><Input id="pack-delta" type="number" step="1" inputMode="numeric" value={delta} onChange={e => setDelta(e.target.value)} placeholder="3 or -1" /></div>
            <div><Label htmlFor="pack-note">Reason (required)</Label><Textarea id="pack-note" maxLength={300} value={note} onChange={e => setNote(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => reset(false)}>Cancel</Button>
            <Button disabled={!valid} loading={pending} loadingText="Saving…" onClick={() => void apply()}>Save adjustment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
