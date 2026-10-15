import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { BillingToggle, MonthlyCards, PackCards } from "@/components/pricing/PricingCards";
import type { Billing } from "@/config/plans";

/** Packs + monthly plans, shared by /pricing and /employers. */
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

