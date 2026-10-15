import { useState } from "react";
import { CheckCircle2, CreditCard, Package, Repeat, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { BillingToggle, MonthlyCards, PackCards } from "@/components/pricing/PricingCards";
import { addDays, BILLING_LABEL, FEATURED_BOOST, findPack, findPlan, money, PERIOD_DAYS, renewalTerms, type Billing, type MonthlyPlanId } from "@/config/plans";
import { buyPack, canPost, postsLeftToday, startPlan, useAccount, takePost } from "@/lib/employer-account";

type Method = "credit" | "pack" | "plan";

export function PostingCheckout({ boost, onDone, onBack }: { boost: boolean; onDone: (msg: string) => void; onBack: () => void }) {
  const a = useAccount();
  const hasPost = canPost(a);
  const [method, setMethod] = useState<Method>(hasPost ? "credit" : "pack");
  const [pack, setPack] = useState<string | null>(null);
  const [plan, setPlan] = useState<MonthlyPlanId | null>(null);
  const [billing, setBilling] = useState<Billing>("auto");
  const [feature, setFeature] = useState(boost);
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const p = pack ? findPack(pack) : null;
  const mp = plan ? findPlan(plan) : null;
  const base = method === "pack" ? p?.price ?? null : method === "plan" ? (mp ? mp.prices[billing] : null) : 0;
  const ready = base != null;
  const total = (base ?? 0) + (feature ? FEATURED_BOOST.price : 0);
  const renews = addDays(new Date(), PERIOD_DAYS);
  const left = postsLeftToday(a);

  const pay = () => {
    if (method === "pack" && pack) buyPack(pack);
    if (method === "plan" && plan) startPlan(plan, billing);
    takePost();
    const msg = method === "plan" ? `Job published on ${mp!.name}` : method === "pack" ? `Pack bought and job published` : "Job published with 1 credit";
    setDone(msg);
  };

  if (done) {
    return (
      <section className="mx-auto max-w-md rounded-xl border border-border bg-surface p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-match-strong-foreground" />
        <h2 className="mt-3 text-xl font-bold text-ink">Your job is live</h2>
        <p className="mt-1 text-sm text-muted-foreground">{done}. It stays up for 30 days.</p>
        <div className="mt-5 rounded-lg bg-background p-3 text-left text-sm">
          <p className="font-semibold text-ink">Add prescreening?</p>
          <p className="text-muted-foreground">Written questions (free) or a short AI interview, set up from Your jobs → Prescreening.</p>
        </div>
        <Button className="mt-4 w-full" onClick={() => onDone(done)}>Go to your jobs</Button>
      </section>
    );
  }

  const opts: { id: Method; icon: typeof Ticket; title: string; text: string; disabled?: boolean }[] = [
    { id: "credit", icon: Ticket, title: "Use a credit", text: a.plan ? `${left} plan post${left === 1 ? "" : "s"} left today · ${a.credits} credits` : `${a.credits} credit${a.credits === 1 ? "" : "s"} left`, disabled: !hasPost },
    { id: "pack", icon: Package, title: "Buy a pack", text: "1, 2 or 5 posts, one-time" },
    { id: "plan", icon: Repeat, title: "Monthly plan", text: "Daily posts + candidate search" },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink">Choose how to post</h2>
        <p className="mt-1 text-sm text-muted-foreground">Every job post stays live for 30 days.</p>
      </div>
      <div role="radiogroup" className="grid gap-3 sm:grid-cols-3">
        {opts.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={method === o.id} disabled={o.disabled} onClick={() => { setMethod(o.id); setAgree(false); }}
            className={cn("flex items-start gap-3 rounded-xl border bg-surface p-4 text-left disabled:opacity-50", method === o.id ? "border-primary ring-2 ring-primary/30" : "border-border")}>
            <o.icon className="mt-0.5 size-5 shrink-0 text-primary" />
            <span><span className="block font-semibold text-ink">{o.title}</span><span className="nums block text-sm text-muted-foreground">{o.text}</span></span>
          </button>
        ))}
      </div>

      {method === "pack" ? <PackCards selected={pack} action={(id) => <Button variant={pack === id ? "default" : "outline"} className="w-full" onClick={() => setPack(id)}>{pack === id ? "Selected" : "Choose"}</Button>} /> : null}
      {method === "plan" ? (
        <div className="space-y-4">
          <BillingToggle value={billing} onChange={setBilling} />
          <MonthlyCards billing={billing} selected={plan} action={(id) => <Button variant={plan === id ? "default" : "outline"} className="w-full" onClick={() => setPlan(id)}>{plan === id ? "Selected" : "Choose"}</Button>} />
        </div>
      ) : null}

      <label htmlFor="addon-feature" className={cn("flex cursor-pointer items-start gap-3 rounded-xl border bg-surface p-4", feature ? "border-featured bg-featured/10" : "border-border")}>
        <Checkbox id="addon-feature" checked={feature} onCheckedChange={(v) => setFeature(v === true)} className="mt-0.5" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{FEATURED_BOOST.label} <span className="font-normal text-muted-foreground">(optional)</span></span>
          <span className="block text-sm text-muted-foreground">Pin your job to the top of search and the home page for {FEATURED_BOOST.days} days.</span>
        </span>
        <span className="nums text-sm font-bold text-ink">{money(FEATURED_BOOST.price)}</span>
      </label>

      {ready ? (
        <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-5">
          <h3 className="font-semibold text-ink">Order summary</h3>
          <dl className="nums mt-4 space-y-2 text-sm">
            {method === "credit" ? <Row k="You get" v={a.plan && left > 0 ? "1 post from your plan" : "1 job post (1 credit)"} /> : null}
            {method === "pack" && p ? <Row k="You get" v={`${p.posts} post credit${p.posts > 1 ? "s" : ""} (1 used now)`} /> : null}
            {method === "plan" && mp ? <Row k="You get" v={`${mp.name} · ${mp.postsPerDay} post${mp.postsPerDay > 1 ? "s" : ""} per day + candidate search`} /> : null}
            <Row k="Price" v={method === "credit" ? "Included" : method === "plan" && mp ? `${money(base!)} / month (${BILLING_LABEL[billing]})` : money(base!)} />
            {feature ? <Row k={`${FEATURED_BOOST.label} (${FEATURED_BOOST.days} days)`} v={money(FEATURED_BOOST.price)} /> : null}
            <div className="border-t border-border pt-2"><Row k="Total today" v={money(total)} bold /></div>
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">
            {method === "plan" ? renewalTerms(billing, base!, renews) : method === "pack" ? "One-time payment. No renewal. Unused credits stay on your account." : "No charge for the post. Your job stays live for 30 days."}
          </p>
          <label htmlFor="agree" className="mt-4 flex items-start gap-2 text-sm text-ink">
            <Checkbox id="agree" checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
            I agree to the terms and renewal conditions
          </label>
          <Button size="lg" className="mt-4 w-full" disabled={!agree} onClick={pay}>
            {total > 0 ? <><CreditCard className="size-4" />Pay {money(total)} and publish</> : "Publish job"}
          </Button>
        </div>
      ) : null}
      <Button variant="ghost" onClick={onBack}>Back to preview</Button>
    </section>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className={cn("text-right text-ink", bold && "font-bold")}>{v}</dd></div>;
}
