import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataList, fmtDate } from "@/components/admin/AdminKit";
import { ListState, useAdminId } from "@/components/admin/LiveAdmin";
import { createPromo, listPromos, promoDiscountLabel, setPromoActive, type NewPromo } from "@/lib/admin-promos";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/promo-codes")({ head: () => pageHead("Admin · Promo codes", "Create and turn off promo codes for job posts, packs and plans."), component: Page });

const EMPTY: NewPromo = { code: "", kind: "percent", value: "", maxUses: "", endsOn: "", firstTimeOnly: false };

function Page() {
  const id = useAdminId();
  const qc = useQueryClient();
  const key = ["admin", "promo-codes", id];
  const query = useQuery({ queryKey: key, queryFn: listPromos, enabled: !!id });
  const [f, setF] = useState<NewPromo>(EMPTY);
  const set = <K extends keyof NewPromo>(k: K) => (v: NewPromo[K]) => setF(s => ({ ...s, [k]: v }));
  const create = useMutation({
    mutationFn: () => createPromo(f),
    onSuccess: () => { toast.success(`Code ${f.code.trim().toUpperCase()} created`); setF(EMPTY); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e) => toast.error((e as Error).message),
  });
  const toggle = useMutation({
    mutationFn: (v: { id: string; active: boolean }) => setPromoActive(v.id, v.active),
    onSuccess: (_d, v) => { toast.success(v.active ? "Code turned on" : "Code turned off"); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e) => toast.error((e as Error).message),
  });
  const value = Number(f.value);
  const free = f.kind === "percent" && value >= 100;
  const valid = /^[A-Za-z0-9_-]{3,30}$/.test(f.code.trim()) && Number.isFinite(value) && value > 0 && (f.kind === "percent" ? value <= 100 : value >= 1 && value <= 1000) && (!f.maxUses.trim() || (Number.isInteger(Number(f.maxUses)) && Number(f.maxUses) >= 1)) && !(free && !f.endsOn);
  // Aron #56: a 100%-off code must have an end date, so a leaked code can't give free posts forever.

  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader title="Promo codes" description="Employers type these on the secure payment page for job posts, packs and monthly plans (not interview credit)." />
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-4 font-semibold text-ink">New code</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5"><Label htmlFor="promo-code">Code</Label><Input id="promo-code" value={f.code} maxLength={30} placeholder="e.g. WELCOME20" className="uppercase" onChange={e => set("code")(e.target.value.replace(/\s/g, ""))} /></div>
          <div className="space-y-1.5"><Label>Discount type</Label>
            <Select value={f.kind} onValueChange={v => set("kind")(v as NewPromo["kind"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="percent">Percent off</SelectItem><SelectItem value="amount">Dollars off</SelectItem></SelectContent></Select>
          </div>
          <div className="space-y-1.5"><Label htmlFor="promo-value">{f.kind === "percent" ? "Percent (1–100)" : "Dollars ($1–$1,000)"}</Label><Input id="promo-value" inputMode="decimal" className="nums" value={f.value} onChange={e => set("value")(e.target.value.replace(/[^\d.]/g, ""))} /></div>
          <div className="space-y-1.5"><Label htmlFor="promo-max">Max uses (optional)</Label><Input id="promo-max" inputMode="numeric" className="nums" value={f.maxUses} placeholder="Unlimited" onChange={e => set("maxUses")(e.target.value.replace(/\D/g, ""))} /></div>
          <div className="min-w-0 space-y-1.5"><Label htmlFor="promo-end">{free ? "Ends on (required for 100% off)" : "Ends on (optional)"}</Label><Input id="promo-end" type="date" className="w-full min-w-0 max-w-full" min={new Date().toISOString().slice(0, 10)} value={f.endsOn} onChange={e => set("endsOn")(e.target.value)} aria-invalid={free && !f.endsOn} />{free && !f.endsOn ? <p className="text-xs text-destructive">Pick an end date for a 100% code.</p> : null}</div>
          <label className="flex items-center gap-2 self-end pb-2 text-sm"><Checkbox checked={f.firstTimeOnly} onCheckedChange={v => set("firstTimeOnly")(v === true)} />First purchase only</label>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Each code applies once per payment. For monthly plans it discounts the first month only.</p>
        <Button className="mt-4" disabled={!valid} loading={create.isPending} loadingText="Creating…" onClick={() => create.mutate()}>Create code</Button>
      </section>
      <ListState loading={query.isLoading} error={query.error} retry={query.refetch} />
      {query.data ? <DataList rows={query.data} rowKey={r => r.id} empty="No promo codes yet." cols={[
        { label: "Code", render: r => <span className="font-mono font-semibold text-ink">{r.code}{!r.livemode ? <span className="ml-2 rounded bg-muted px-1.5 py-0.5 font-sans text-xs font-normal text-muted-foreground">Test</span> : null}</span> },
        { label: "Discount", render: r => <span>{promoDiscountLabel(r)}{r.first_time_only ? <span className="block text-xs text-muted-foreground">First purchase only</span> : null}</span> },
        { label: "Used", render: r => <span className="nums">{r.times_redeemed}{r.max_redemptions != null ? ` of ${r.max_redemptions}` : ""}</span> },
        { label: "Ends", render: r => fmtDate(r.expires_at) },
        { label: "On", render: r => <Switch aria-label={`Turn ${r.code} ${r.active ? "off" : "on"}`} checked={r.active} disabled={toggle.isPending} onCheckedChange={v => toggle.mutate({ id: r.id, active: v })} /> },
      ]} /> : null}
    </PageContainer>
  );
}
