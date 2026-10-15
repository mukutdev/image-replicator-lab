import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CreditCard, Download, PauseCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { invoices } from "@/mocks";
import { AccountSummary } from "@/components/employer/AccountSummary";
import { BillingToggle, MonthlyCards, PackCards } from "@/components/pricing/PricingCards";
import { findPack, findPlan, money, type Billing } from "@/config/plans";
import { buyPack, cancelPlan, startPlan, useAccount } from "@/lib/employer-account";

export const Route = createFileRoute("/employer/billing")({
  head: () => pageHead("Billing", "Your job pack credits, monthly plan and invoices."),
  component: BillingPage,
});

function BillingPage() {
  const [state, setState] = useState<"normal" | "failed" | "paused">("normal");
  const [billing, setBilling] = useState<Billing>("auto");
  const a = useAccount();
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border p-2 text-xs">
        <span className="px-1 font-semibold uppercase tracking-wide text-muted-foreground">Demo (preview only)</span>
        {(["normal", "failed", "paused"] as const).map((s) => (
          <button key={s} type="button" onClick={() => setState(s)} className={cn("rounded-full px-3 py-1 font-semibold", state === s ? "bg-ink text-ink-foreground" : "bg-muted text-ink")}>
            {s === "normal" ? "Normal" : s === "failed" ? "Failed payment" : "Paused"}
          </button>
        ))}
      </div>
      {state === "failed" ? (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 sm:flex-row sm:items-center">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />
          <p className="flex-1 text-sm text-ink">Your last payment failed. We'll retry automatically. Update your card to avoid interruption.</p>
          <Button size="sm" onClick={() => toast("Card update opens here once payments are connected")}><CreditCard className="size-4" />Update card</Button>
        </div>
      ) : state === "paused" ? (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-featured bg-featured/10 p-4 sm:flex-row sm:items-center">
          <PauseCircle className="size-5 shrink-0 text-ink" />
          <p className="flex-1 text-sm text-ink">Your plan is paused because of an unpaid invoice. Live jobs stay up until they expire. New postings are disabled.</p>
          <Button size="sm" onClick={() => toast("Invoice payment opens here once payments are connected")}>Pay invoice</Button>
        </div>
      ) : null}
      <PageHeader
        title="Billing"
        description="Job pack credits, your monthly plan and invoices."
        action={<Button variant="outline" onClick={() => toast("Billing portal opens here once payments are connected")}><CreditCard className="size-4" />Manage billing</Button>}
      />
      <AccountSummary compact />
      {a.plan ? <Button variant="outline" onClick={() => { cancelPlan(); toast.success("Monthly plan cancelled"); }}>Cancel monthly plan</Button> : null}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink">Job packs</h2>
        <PackCards action={(id) => <Button variant="outline" className="w-full" onClick={() => { buyPack(id); toast.success(`${findPack(id)!.posts} credit(s) added (demo, no charge)`); }}>Buy for {money(findPack(id)!.price)}</Button>} />
      </section>
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Monthly plans</h2>
          <BillingToggle value={billing} onChange={setBilling} />
        </div>
        <MonthlyCards billing={billing} selected={a.plan?.id ?? null} action={(id) => (
          <Button className="w-full" variant={a.plan?.id === id ? "outline" : "default"} disabled={a.plan?.id === id && a.plan.billing === billing}
            onClick={() => { startPlan(id, billing); toast.success(`${findPlan(id).name} started (demo, no charge)`); }}>
            {a.plan?.id === id && a.plan.billing === billing ? "Your plan" : `Start ${findPlan(id).name}`}
          </Button>
        )} />
        <p className="text-sm text-muted-foreground">Compare everything on the <Link to="/pricing" className="text-primary hover:underline">pricing page</Link>.</p>
      </section>

      <section className="rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-5 py-3 font-semibold text-ink">Invoices</h2>
        <ul className="divide-y divide-border">
          {invoices.map((inv) => (
            <li key={inv.id} className="flex items-center gap-4 px-5 py-3 text-sm">
              <Link to="/employer/receipt/$invoiceId" params={{ invoiceId: inv.id }} className="min-w-0 flex-1 hover:text-primary">
                <p className="font-medium text-ink hover:text-primary">{inv.id}</p>
                <p className="truncate text-xs text-muted-foreground">{inv.date} · {inv.plan}</p>
              </Link>
              <span className="nums font-semibold text-ink">${inv.amount.toFixed(2)}</span>
              <span className="hidden rounded-full bg-match-strong px-2.5 py-0.5 text-xs font-semibold text-match-strong-foreground sm:inline">{inv.status}</span>
              <Button variant="ghost" size="icon" aria-label={`Download ${inv.id}`} onClick={() => toast("PDF download comes later")}><Download className="size-4" /></Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
