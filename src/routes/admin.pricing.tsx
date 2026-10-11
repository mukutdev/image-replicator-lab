import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Info, Lock } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pageHead } from "@/lib/seo";
import { money, priceFor, setPricing, usePricing } from "@/lib/pricing";

export const Route = createFileRoute("/admin/pricing")({
  head: () => pageHead("Admin · Pricing", "Set the job posting price and the recurring plan discount."),
  component: AdminPricing,
});

function AdminPricing() {
  const current = usePricing();
  const [price, setPrice] = useState(String(current.regularPrice));
  const [pct, setPct] = useState(String(current.discountPct));
  const p = Math.max(0, Number(price) || 0);
  const d = Math.min(100, Math.max(0, Number(pct) || 0));
  const preview = priceFor("recurring_posting", p, { regularPrice: p, discountPct: d });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Pricing" description="Job posting price and recurring plan discount." />
      <section className="grid gap-5 rounded-xl border border-border bg-surface p-5 sm:grid-cols-2 sm:p-6">
        <div className="space-y-1.5">
          <Label htmlFor="price" className="text-ink">Regular 30-day posting price ($)</Label>
          <Input id="price" type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pct" className="text-ink">Recurring discount (%)</Label>
          <Input id="pct" type="number" min={0} max={100} value={pct} onChange={(e) => setPct(e.target.value)} />
        </div>
        <div className="nums rounded-lg bg-background p-4 sm:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Live preview</p>
          <p className="mt-2 text-sm text-foreground">One-time posting: <b className="text-ink">{money(p)}</b></p>
          <p className="text-sm text-foreground">Recurring plan: <b className="text-ink">{money(preview.total)} every 30 days</b> · saves {money(preview.discount)} ({d}%)</p>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        <h2 className="font-semibold text-ink">Discount applies to</h2>
        <div className="mt-4 space-y-3 text-sm">
          <label className="flex items-center gap-2"><Checkbox checked disabled />Recurring job posting <Lock className="size-3.5 text-muted-foreground" /></label>
          <label className="flex items-center gap-2 text-muted-foreground"><Checkbox checked={false} disabled />Featured boost</label>
          <label className="flex items-center gap-2 text-muted-foreground"><Checkbox checked={false} disabled />Other upgrades</label>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">The discount is only ever applied to the recurring job posting.</p>
      </section>

      <p className="flex gap-2 rounded-lg border border-border bg-background p-4 text-sm text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0" />Price changes apply to new subscriptions. Existing subscribers keep their current price unless you migrate them.</p>
      <Button onClick={() => { setPricing({ regularPrice: p, discountPct: d }); toast.success("Pricing saved"); }}>Save pricing</Button>
    </div>
  );
}
