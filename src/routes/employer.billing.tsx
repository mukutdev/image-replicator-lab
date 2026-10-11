import { createFileRoute } from "@tanstack/react-router";
import { Check, CreditCard, Download, Minus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { currentEmployer, employerPlans, invoices, planFeatures } from "@/mocks";

export const Route = createFileRoute("/employer/billing")({
  head: () => pageHead("Billing", "Your plan, plan comparison and invoices."),
  component: BillingPage,
});

function Cell({ v }: { v: string | boolean }) {
  if (v === true) return <Check className="mx-auto size-4 text-match-strong-foreground" aria-label="Included" />;
  if (v === false) return <Minus className="mx-auto size-4 text-muted-foreground" aria-label="Not included" />;
  return <span className="nums text-ink">{v}</span>;
}

function BillingPage() {
  const current = currentEmployer.plan.toLowerCase();
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        title="Billing"
        description={`You're on the ${currentEmployer.plan} plan. Next invoice Oct 1, 2026.`}
        action={<Button variant="outline" onClick={() => toast("Billing portal opens here once payments are connected")}><CreditCard className="size-4" />Manage billing</Button>}
      />

      <div className="grid gap-4 md:grid-cols-3">
        {employerPlans.map((p) => {
          const isCurrent = p.id === current;
          return (
            <div key={p.id} className={cn("relative rounded-xl border bg-surface p-6", isCurrent ? "border-2 border-primary" : "border-border")}>
              {isCurrent ? <span className="absolute -top-3 left-6 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground">Current plan</span> : null}
              <h2 className="text-lg font-semibold text-ink">{p.name}</h2>
              <p className="text-sm text-muted-foreground">{p.tagline}</p>
              <p className="nums mt-4 text-3xl font-bold text-ink">${p.price}<span className="text-sm font-normal text-muted-foreground"> /month</span></p>
              <Button className="mt-5 w-full" variant={isCurrent ? "outline" : p.id === "pro" ? "default" : "outline"} disabled={isCurrent}
                onClick={() => toast.success(`Switching to ${p.name} — checkout comes later`)}>
                {isCurrent ? "Your plan" : `Upgrade to ${p.name}`}
              </Button>
            </div>
          );
        })}
      </div>

      <section className="hidden overflow-x-auto rounded-xl border border-border bg-surface sm:block">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-background">
            <tr>
              <th className="px-5 py-3 text-left font-semibold text-ink">Compare features</th>
              {employerPlans.map((p) => (
                <th key={p.id} className={cn("px-3 py-3 text-center font-semibold", p.id === current ? "bg-primary/5 text-primary" : "text-ink")}>{p.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {planFeatures.map((f) => (
              <tr key={f.label}>
                <td className="px-5 py-3 text-foreground">{f.label}</td>
                {f.values.map((v, i) => (
                  <td key={i} className={cn("px-3 py-3 text-center", employerPlans[i]?.id === current && "bg-primary/5")}><Cell v={v} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Phone: one card per plan instead of a scrolling table */}
      <div className="space-y-4 sm:hidden">
        {employerPlans.map((p) => (
          <div key={p.id} className={cn("rounded-xl border bg-surface p-5", p.id === current ? "border-2 border-primary" : "border-border")}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-ink">{p.name}</h3>
              {p.id === current ? <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">Current</span> : null}
            </div>
            <ul className="mt-3 divide-y divide-border">
              {planFeatures.map((f) => (
                <li key={f.label} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 text-foreground">{f.label}</span>
                  <span className="shrink-0"><Cell v={f.values[employerPlans.indexOf(p)]} /></span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-5 py-3 font-semibold text-ink">Invoices</h2>
        <ul className="divide-y divide-border">
          {invoices.map((inv) => (
            <li key={inv.id} className="flex items-center gap-4 px-5 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{inv.id}</p>
                <p className="text-xs text-muted-foreground">{inv.date}</p>
              </div>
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
