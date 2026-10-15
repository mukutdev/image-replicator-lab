import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { BillingToggle, MonthlyCards, PackCards } from "@/components/pricing/PricingCards";
import type { Billing } from "@/config/plans";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/pricing")({
  head: () => pageHead("Pricing", "Job packs from $75, or monthly plans with daily job posts and candidate search. Same prices for companies and agencies."),
  component: PricingPage,
});

const faq = [
  { q: "What's the difference between Flexible and Auto-renew?", a: "Flexible is month to month and never renews on its own. Auto-renew costs less and renews every month until you cancel." },
  { q: "Do pack credits expire?", a: "No. Each pack adds post credits to your account. One credit = one 30-day job post." },
  { q: "Can I search and contact candidates with a pack?", a: "No. Candidate search and contacting are included with the monthly plans only." },
  { q: "When do daily posts reset?", a: "Every day at midnight. Unused posts don't carry over." },
  { q: "Do agencies pay more?", a: "No. Companies and recruiting agencies pay the same prices." },
];

export function PricingSections() {
  const [billing, setBilling] = useState<Billing>("auto");
  const post = <Button asChild variant="outline" className="w-full"><Link to="/employer/jobs/new">Post a job</Link></Button>;
  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-ink">Job packs</h2>
          <p className="text-sm text-muted-foreground">One-time payment. Each purchase adds post credits.</p>
        </div>
        <PackCards action={() => post} />
      </section>
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Monthly plans</h2>
            <p className="text-sm text-muted-foreground">New posts every day, plus candidate search and contacting.</p>
          </div>
          <BillingToggle value={billing} onChange={setBilling} />
        </div>
        <MonthlyCards billing={billing} action={() => <Button asChild className="w-full"><Link to="/employer/billing">Choose plan</Link></Button>} />
      </section>
    </div>
  );
}

function PricingPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        <PageHeader eyebrow="Pricing" title="Simple pricing for every employer" description="Same prices for companies and recruiting agencies. No real payment is taken in this preview." />
        <PricingSections />
        <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-ink">Questions</h2>
          <dl className="mt-4 divide-y divide-border">
            {faq.map((f) => (
              <div key={f.q} className="py-3">
                <dt className="font-semibold text-ink">{f.q}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </PublicLayout>
  );
}
