import { useState } from "react";
import { Check, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { addDays, fmtDate, money, PERIOD_DAYS, priceFor, usePricing } from "@/lib/pricing";

export type PostingPlan = "one_time" | "recurring";

export function PostingCheckout({ boostPrice, onPay, onBack }: { boostPrice: number | null; onPay: (plan: PostingPlan) => void; onBack: () => void }) {
  const s = usePricing();
  const [plan, setPlan] = useState<PostingPlan | null>(null);
  const one = priceFor("one_time_posting", s.regularPrice, s);
  const rec = priceFor("recurring_posting", s.regularPrice, s);
  const boost = boostPrice != null ? priceFor("featured_boost", boostPrice, s) : null;
  const chosen = plan === "recurring" ? rec : one;
  const today = chosen.total + (boost?.total ?? 0);
  const renew = fmtDate(addDays(new Date(), PERIOD_DAYS));

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink">Choose how to post</h2>
        <p className="mt-1 text-sm text-muted-foreground">Both options give you a full 30-day job posting.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className={cn("flex flex-col rounded-xl border bg-surface p-5 sm:p-6", plan === "one_time" ? "border-primary ring-2 ring-primary/30" : "border-border")}>
          <h3 className="text-lg font-semibold text-ink">One-time job posting</h3>
          <ul className="mt-4 space-y-2 text-sm text-foreground">
            <Li>30-day job posting</Li><Li>One-time payment</Li>
          </ul>
          <p className="nums mt-6 text-3xl font-bold text-ink">{money(one.total)}</p>
          <div className="flex-1" />
          <Button variant="outline" size="lg" className="mt-6 w-full" onClick={() => setPlan("one_time")}>Post once for {money(one.total)}</Button>
        </div>
        <div className={cn("relative flex flex-col rounded-xl border-2 bg-surface p-5 sm:p-6", plan === "recurring" ? "border-primary ring-2 ring-primary/30" : "border-primary/60")}>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">Best value</span>
            <span className="rounded-full bg-match-strong px-2.5 py-0.5 text-xs font-semibold text-match-strong-foreground">Save {s.discountPct}%</span>
          </div>
          <h3 className="mt-3 text-lg font-semibold text-ink">JobsAnytime Recurring Plan</h3>
          <ul className="mt-4 space-y-2 text-sm text-foreground">
            <Li>30-day job posting</Li><Li>Automatically renews every 30 days and keeps your job active</Li><Li>Cancel anytime</Li>
          </ul>
          <p className="nums mt-6 text-sm text-muted-foreground">Regular price <s>{money(rec.regular)}</s></p>
          <p className="nums text-3xl font-bold text-ink">{money(rec.total)} <span className="text-sm font-normal text-muted-foreground">every 30 days</span></p>
          <p className="nums mt-1 text-sm font-semibold text-match-strong-foreground">You save {money(rec.discount)} every 30 days</p>
          <div className="flex-1" />
          <Button size="lg" className="mt-6 w-full" onClick={() => setPlan("recurring")}><Repeat className="size-4" />Start recurring plan, {money(rec.total)} / 30 days</Button>
        </div>
      </div>
      <p className="text-center text-sm text-muted-foreground">Recurring plan = the same 30-day posting, {s.discountPct}% cheaper, renewed automatically until you cancel.</p>

      {plan ? (
        <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-5">
          <h3 className="font-semibold text-ink">Order summary</h3>
          <dl className="nums mt-4 space-y-2 text-sm">
            <Row k="Plan" v={plan === "recurring" ? "JobsAnytime Recurring Plan" : "One-time job posting"} />
            <Row k="Regular price" v={money(chosen.regular)} />
            {plan === "recurring" ? <Row k="Discount" v={`−${money(chosen.discount)} (${s.discountPct}%)`} accent /> : null}
            {boost ? <Row k="Featured boost (14 days)" v={money(boost.total)} /> : null}
            <div className="border-t border-border pt-2"><Row k="Total today" v={money(today)} bold /></div>
          </dl>
          {plan === "recurring" ? <p className="mt-2 text-xs text-muted-foreground">Then {money(rec.total)} every 30 days starting {renew}. Cancel anytime.</p> : null}
          <Button size="lg" className="mt-4 w-full" onClick={() => onPay(plan)}>Pay {money(today)} and publish</Button>
        </div>
      ) : null}
      <Button variant="ghost" onClick={onBack}>Back to preview</Button>
    </section>
  );
}

function Li({ children }: { children: string }) {
  return <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{children}</li>;
}
function Row({ k, v, bold, accent }: { k: string; v: string; bold?: boolean; accent?: boolean }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className={cn("text-right text-ink", bold && "font-bold", accent && "font-semibold text-match-strong-foreground")}>{v}</dd></div>;
}
