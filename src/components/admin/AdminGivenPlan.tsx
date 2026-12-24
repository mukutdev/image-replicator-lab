import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fmtDate } from "@/components/admin/AdminKit";
import { endGivenPlan, getGivenPlans, givePlan, parsePaid } from "@/lib/admin-given-plans";

const PLANS: [string, string][] = [["recruiter_pro", "Agency · 2 WhatsApp jobs a day"], ["recruiter_agency", "Premium · 3 WhatsApp jobs a day"], ["employer_monthly", "Employer Monthly"]];
const err = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** Dec 24: give an employer a monthly plan without a card (they pay JobsAnytime directly / concierge). Works like a paid plan; never renews. */
export function AdminGivenPlan({ userId, companyId }: { userId: string | undefined; companyId: string }) {
  const qc = useQueryClient();
  const key = ["admin", "given-plans", userId, companyId];
  const q = useQuery({ queryKey: key, enabled: !!userId, queryFn: () => getGivenPlans(companyId) });
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState("recruiter_pro");
  const [months, setMonths] = useState("1");
  const [paid, setPaid] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const live = (q.data ?? []).find(p => p.live);
  const upcoming = (q.data ?? []).filter(p => !p.ended_at && !p.live && Date.parse(p.starts_at) > Date.now());
  const paidParsed = parsePaid(paid);
  const m = Number(months);
  const valid = paidParsed !== null && Number.isInteger(m) && m >= 1 && m <= 12;
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin"] });
  const give = async () => {
    setBusy("give");
    try {
      const r = await givePlan(companyId, plan, m, paidParsed === "" ? null : paidParsed, note);
      toast.success(`Plan given until ${fmtDate(r.ends_at)}`);
      setOpen(false); setPaid(""); setNote(""); setMonths("1");
      await refresh();
    } catch (e) { toast.error(err(e)); } finally { setBusy(null); }
  };
  const end = async (id: string) => {
    setBusy(id);
    try { await endGivenPlan(id); toast.success("Plan ended"); await refresh(); }
    catch (e) { toast.error(err(e)); } finally { setBusy(null); }
  };
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span>{q.isLoading ? "Loading…" : q.isError ? <span className="text-destructive">{err(q.error)}</span> : live ? `${live.plan} until ${fmtDate(live.ends_at)}` : "None"}</span>
        <Button size="sm" variant="outline" className="h-7" disabled={!q.data} onClick={() => setOpen(true)}>{live ? "Add months" : "Give plan"}</Button>
        {live ? <Button size="sm" variant="ghost" className="h-7" loading={busy === live.id} loadingText="Ending…" onClick={() => void end(live.id)}>End now</Button> : null}
      </div>
      {upcoming.map(u => <p key={u.id} className="text-xs text-muted-foreground">Next: {u.plan} {fmtDate(u.starts_at)} – {fmtDate(u.ends_at)}</p>)}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Give a monthly plan</DialogTitle>
            <DialogDescription>For employers who pay you directly. It works like a paid plan (limits, featured posts, daily WhatsApp jobs) and ends by itself. If they already have one, the new months start after it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm"><span className="mb-1 block font-medium text-ink">Plan</span>
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={plan} onChange={e => setPlan(e.target.value)}>
                {PLANS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <label className="block text-sm"><span className="mb-1 block font-medium text-ink">Months</span>
              <Input type="number" min="1" max="12" step="1" inputMode="numeric" value={months} onChange={e => setMonths(e.target.value)} aria-invalid={!(Number.isInteger(m) && m >= 1 && m <= 12)} />
            </label>
            <label className="block text-sm"><span className="mb-1 block font-medium text-ink">Amount they paid you (optional)</span>
              <span className="flex items-center gap-1">$<Input type="number" min="0" step="0.01" inputMode="decimal" value={paid} onChange={e => setPaid(e.target.value)} aria-invalid={paidParsed === null} /></span>
            </label>
            <label className="block text-sm"><span className="mb-1 block font-medium text-ink">Note (optional)</span>
              <Input maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Paid by Zelle Dec 24" />
            </label>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!valid} loading={busy === "give"} loadingText="Saving…" onClick={() => void give()}>Give plan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
