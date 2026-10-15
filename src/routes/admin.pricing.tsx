import { createFileRoute } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";
import { FEATURED_BOOST, JOB_PACKS, MONTHLY_PLANS, money, perPost } from "@/config/plans";

export const Route = createFileRoute("/admin/pricing")({
  head: () => pageHead("Admin · Pricing", "Job packs, monthly plans and add-on prices."),
  component: AdminPricing,
});

function AdminPricing() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Pricing" description="Job packs, monthly plans and add-ons. Same prices for companies and agencies." />
      <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        <h2 className="font-semibold text-ink">Job packs (one-time)</h2>
        <ul className="nums mt-3 divide-y divide-border text-sm">
          {JOB_PACKS.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 py-2"><span className="text-foreground">{p.posts} post{p.posts > 1 ? "s" : ""}</span><span className="text-ink"><b>{money(p.price)}</b> <span className="text-muted-foreground">· {money(perPost(p))}/post</span></span></li>
          ))}
        </ul>
      </section>
      <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        <h2 className="font-semibold text-ink">Monthly plans</h2>
        <ul className="nums mt-3 divide-y divide-border text-sm">
          {MONTHLY_PLANS.map((p) => (
            <li key={p.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:justify-between">
              <span className="text-foreground">{p.name} · {p.postsPerDay} post{p.postsPerDay > 1 ? "s" : ""}/day</span>
              <span className="text-ink">Flexible <b>{money(p.prices.flexible)}</b> · Auto-renew <b>{money(p.prices.auto)}</b> / month</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">Monthly plans unlock candidate search and contacting. Packs don't.</p>
      </section>
      <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        <h2 className="font-semibold text-ink">Add-ons</h2>
        <p className="nums mt-3 text-sm text-foreground">{FEATURED_BOOST.label}: <b className="text-ink">{money(FEATURED_BOOST.price)}</b> / {FEATURED_BOOST.days} days</p>
      </section>
      <p className="flex gap-2 rounded-lg border border-border bg-background p-4 text-sm text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0" />All prices come from one shared plans list. Price changes apply to new purchases; existing subscribers keep their current price unless you migrate them.</p>
    </div>
  );
}
