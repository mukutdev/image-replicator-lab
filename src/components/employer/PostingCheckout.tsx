import { useState } from "react";
import { CheckCircle2, CreditCard, FileText, Package, Repeat, Star, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { MonthlyCards, PackCard } from "@/components/pricing/PricingCards";
import { addDays, canHideSalary, findPlan, money, PERIOD_DAYS, renewalTerms, usePricing, type MonthlyPlanId, type PostTier } from "@/config/plans";
import { planPostsLeft, useAccount } from "@/lib/employer-account";
import type { PostType } from "@/lib/db/types";

type Method = "free" | "standard" | "featured" | "credit" | "plan";
export type CheckoutResult = { title: string; text: string };
export const postTypeFor = (m: Method): PostType => (m === "free" ? "free" : m === "featured" ? "featured" : m === "plan" ? "plan" : "standard");

/** Post-a-job checkout: Free / Standard / Featured / pack credit / monthly plan → summary → saves the job via onSubmit. */
export function PostingCheckout({ hasSalary, freeBlocked, onSubmit, onDone, onBack }: {
  hasSalary: boolean;
  freeBlocked: boolean;
  onSubmit: (o: { postType: PostType; hideSalary: boolean }) => Promise<CheckoutResult | null>;
  onDone: () => void;
  onBack: () => void;
}) {
  const a = useAccount();
  const pr = usePricing();
  const planLeft = planPostsLeft(a);
  const [method, setMethod] = useState<Method>(planLeft > 0 ? "plan" : a.credits > 0 ? "credit" : "standard");
  const [buyNewPack, setBuyNewPack] = useState(false);
  const [plan, setPlan] = useState<MonthlyPlanId | null>(a.plan?.id ?? null);
  const [hideSalary, setHideSalary] = useState(false);
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState<CheckoutResult | null>(null);

  const tier: PostTier = method === "free" ? "free" : method === "featured" ? "featured" : "standard";
  const freeNoSalary = method === "free" && !hasSalary;
  const usingExistingPlan = method === "plan" && !!a.plan && planLeft > 0 && plan === a.plan.id;
  const mp = plan ? findPlan(plan) : null;
  const price =
    method === "free" ? 0
    : method === "standard" ? pr.posts.standard.price
    : method === "featured" ? pr.posts.featured.price
    : method === "credit" ? (a.credits > 0 && !buyNewPack ? 0 : pr.pack.price)
    : usingExistingPlan ? 0 : mp?.price ?? null;
  const ready = price != null && !(method === "free" && freeNoSalary);
  const renews = addDays(new Date(), PERIOD_DAYS);

  const [paying, setPaying] = useState(false);
  const pay = async () => {
    setPaying(true);
    try {
      const r = await onSubmit({ postType: postTypeFor(method), hideSalary: canHideSalary(tier) && hideSalary });
      if (r) setDone(r);
    } finally {
      setPaying(false);
    }
  };

  if (done) {
    return (
      <section className="mx-auto max-w-md rounded-xl border border-border bg-surface p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-match-strong-foreground" />
        <h2 className="mt-3 text-xl font-bold text-ink">{done.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{done.text}</p>
        <div className="mt-5 rounded-lg bg-background p-3 text-left text-sm">
          <p className="font-semibold text-ink">Add prescreening?</p>
          <p className="text-muted-foreground">{tier === "free" ? "Free posts can use written questions." : "Written questions or a short AI interview, included in your post."} Set it up from Your jobs → Prescreening.</p>
        </div>
        <Button className="mt-4 w-full" onClick={onDone}>Go to your jobs</Button>
      </section>
    );
  }

  const opts: { id: Method; icon: typeof Ticket; title: string; text: string }[] = [
    { id: "free", icon: FileText, title: pr.posts.free.name, text: "Website only · Free" },
    { id: "standard", icon: Ticket, title: pr.posts.standard.name, text: money(pr.posts.standard.price) },
    { id: "featured", icon: Star, title: pr.posts.featured.name, text: money(pr.posts.featured.price) },
    { id: "credit", icon: Package, title: "Use pack credit", text: a.credits ? `${a.credits} credit${a.credits === 1 ? "" : "s"} left` : `${pr.pack.name} ${money(pr.pack.price)}` },
    { id: "plan", icon: Repeat, title: "Monthly plan", text: a.plan ? `${findPlan(a.plan.id).name}${planLeft === Infinity ? "" : ` · ${planLeft} left`}` : `From ${money(Math.min(...pr.monthly.map((m) => m.price)))}/mo` },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink">Choose how to post</h2>
        <p className="mt-1 text-sm text-muted-foreground">Every job post stays live for 30 days.</p>
      </div>
      <div role="radiogroup" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {opts.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={method === o.id} onClick={() => { setMethod(o.id); setAgree(false); if (o.id === "free") setHideSalary(false); }}
            className={cn("flex items-start gap-3 rounded-xl border bg-surface p-4 text-left", method === o.id ? "border-primary ring-2 ring-primary/30" : "border-border")}>
            <o.icon className="mt-0.5 size-5 shrink-0 text-primary" />
            <span><span className="block font-semibold text-ink">{o.title}</span><span className="nums block text-sm text-muted-foreground">{o.text}</span></span>
          </button>
        ))}
      </div>

      {method === "free" || method === "standard" || method === "featured" ? (
        <div className="rounded-xl border border-border bg-surface p-4 text-sm">
          <p className="font-semibold text-ink">{pr.posts[tier].name} includes</p>
          <ul className="mt-2 grid gap-1 text-foreground sm:grid-cols-2">
            {pr.posts[tier].includes.map((f) => <li key={f}>✓ {f}</li>)}
            {tier === "free" ? <li>✓ First <span className="nums">{pr.freeUnlockedResumes}</span> matched resumes unlocked</li> : null}
          </ul>
        </div>
      ) : null}

      {method === "free" && freeBlocked ? (
        <div role="alert" className="rounded-xl border border-featured bg-featured/10 p-4 text-sm text-ink">
          You already have an open free post. Close it or choose Standard. If you continue, this job is saved as a draft.
          <Button size="sm" className="mt-3 block" onClick={() => setMethod("standard")}>Post as Standard ({money(pr.posts.standard.price)})</Button>
        </div>
      ) : null}
      {method === "free" && !freeBlocked && freeNoSalary ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-ink">Free posts need a salary range. Go back and add a minimum and maximum salary.</p>
      ) : null}

      {method === "credit" ? (
        <div className="max-w-sm space-y-3">
          {a.credits > 0 ? (
            <label className="flex items-center gap-2 text-sm text-ink"><Checkbox checked={buyNewPack} onCheckedChange={(v) => setBuyNewPack(v === true)} />Buy another {pr.pack.name} too</label>
          ) : <p className="text-sm text-muted-foreground">You have no pack credits. Buy a pack to post as Standard.</p>}
          {a.credits === 0 || buyNewPack ? <PackCard selected action={null} /> : null}
        </div>
      ) : null}
      {method === "plan" ? (
        <MonthlyCards selected={plan} action={(id) => <Button variant={plan === id ? "default" : "outline"} className="w-full" onClick={() => setPlan(id)}>{a.plan?.id === id ? "Your plan" : plan === id ? "Selected" : "Choose"}</Button>} />
      ) : null}

      {ready ? (
        <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-5">
          <h3 className="font-semibold text-ink">Order summary</h3>
          <dl className="nums mt-4 space-y-2 text-sm">
            <Row k="You get" v={
              method === "credit" ? `1 ${pr.posts.standard.name} (1 pack credit)${a.credits === 0 || buyNewPack ? ` + ${pr.pack.posts - 1} credits left` : ""}`
              : method === "plan" && mp ? `${mp.name}${usingExistingPlan ? " · 1 active post" : ""}`
              : `${pr.posts[tier].name} · 30 days`} />
            <Row k="Price" v={method === "plan" && mp && !usingExistingPlan ? `${money(price!)} / month` : price ? money(price) : "Included"} />
            <div className="border-t border-border pt-2"><Row k="Total today" v={money(price!)} bold /></div>
          </dl>
          <label htmlFor="hide-salary" className={cn("mt-3 flex items-start gap-2 text-sm", canHideSalary(tier) ? "text-ink" : "text-muted-foreground")}>
            <Checkbox id="hide-salary" checked={hideSalary} disabled={!canHideSalary(tier)} onCheckedChange={(v) => setHideSalary(v === true)} className="mt-0.5" />
            <span>Hide salary on the listing{canHideSalary(tier) ? "" : " (not available on free posts)"}</span>
          </label>
          <p className="mt-2 text-xs text-muted-foreground">
            {method === "plan" && !usingExistingPlan ? renewalTerms(price!, renews) : method === "credit" && (a.credits === 0 || buyNewPack) ? "One-time payment. Pack credits never expire." : "One-time. No renewal."}
          </p>
          <label htmlFor="agree" className="mt-4 flex items-start gap-2 text-sm text-ink">
            <Checkbox id="agree" checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
            I agree to the terms and renewal conditions
          </label>
          <Button size="lg" className="mt-4 w-full" disabled={!agree} loading={paying} loadingText="Saving…" onClick={() => void pay()}>
            {method === "free" && !freeBlocked ? "Submit for review" : <><CreditCard className="size-4" />Save as draft</>}
          </Button>
          {method !== "free" ? <p className="mt-2 text-center text-xs text-muted-foreground">Paid posts go live after payment (coming soon). No card is charged.</p> : null}
        </div>
      ) : null}
      <Button variant="ghost" onClick={onBack}>Back to preview</Button>
    </section>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className={cn("text-right text-ink", bold && "font-bold")}>{v}</dd></div>;
}
