import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, FileText, Package, Repeat, Star, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { MonthlyCards, PackCard } from "@/components/pricing/PricingCards";
import { toast } from "sonner";
import { postTypeFor, type PostingMethod } from "@/lib/employer-launch";
import { PAID_DRAFT } from "@/lib/employer-jobs";
export { postTypeFor } from "@/lib/employer-launch";
import { canHideSalary, findPlan, money, usePricing, type MonthlyPlanId, type PostTier } from "@/config/plans";
import type { PostType } from "@/lib/db/types";
import { PAYMENTS_TEST_MODE, startCheckout, TEST_MODE_NOTICE, formatCents, type PaidProduct } from "@/lib/payments";
import { SHOW_UPCOMING } from "@/config/features";
import { HelpTip } from "@/components/jobsanytime/HelpTip";
import { InterviewSetupCard } from "@/components/employer/InterviewSetupCard";

type Method = PostingMethod;
export type CheckoutDraft = { method: Method; plan: MonthlyPlanId | null; hideSalary: boolean; agree: boolean };
export type CheckoutResult = { title: string; text: string; jobId?: string };
/** `done` shows the success panel (free / coming-soon methods); `jobId` continues to Stripe checkout. */
export type SubmitOutcome = { done?: CheckoutResult; jobId?: string };

/** Post-a-job checkout: Free / Standard / Featured / pack credit / monthly plan → summary → saves the job via onSubmit. */
export function PostingCheckout({ hasSalary, freeBlocked, onSubmit, onDone, onBack, savedSelection, onSelectionChange }: {
  hasSalary: boolean;
  freeBlocked: boolean;
  onSubmit: (o: { postType: PostType; hideSalary: boolean }) => Promise<SubmitOutcome | null>;
  onDone: () => void;
  onBack: () => void;
  savedSelection?: CheckoutDraft;
  onSelectionChange?: (value: CheckoutDraft) => void;
}) {
  const pr = usePricing();
  const [method, setMethod] = useState<Method>(savedSelection?.method ?? "free");
  const [plan, setPlan] = useState<MonthlyPlanId | null>(savedSelection?.plan ?? null);
  const [hideSalary, setHideSalary] = useState(savedSelection?.hideSalary ?? false);
  const [agree, setAgree] = useState(savedSelection?.agree ?? false);
  useEffect(() => { onSelectionChange?.({ method, plan, hideSalary, agree }); }, [method, plan, hideSalary, agree]);
  const [done, setDone] = useState<CheckoutResult | null>(null);

  const tier: PostTier = method === "free" ? "free" : method === "featured" ? "featured" : "standard";
  const freeNoSalary = method === "free" && !hasSalary;
  const mp = plan ? findPlan(plan) : null;
  const price =
    method === "free" ? 0
    : method === "standard" ? pr.posts.standard.price
    : method === "featured" ? pr.posts.featured.price
    : method === "credit" ? pr.pack.price
    : mp?.price ?? null;
  const ready = price != null && !(method === "free" && freeNoSalary);

  const livePaid = method === "standard" || method === "featured";
  const [paying, setPaying] = useState(false);
  const [redirectAmount, setRedirectAmount] = useState<number | null>(null);
  const pay = async () => {
    if (paying) return;
    setPaying(true);
    try {
      const r = await onSubmit({ postType: postTypeFor(method), hideSalary: canHideSalary(tier) && hideSalary });
      if (!r) { setPaying(false); return; }
      if (r.jobId) {
        // Paid post saved as draft → open Stripe checkout.
        const url = await startCheckout(r.jobId, method as PaidProduct, window.location.origin, undefined, setRedirectAmount);
        await new Promise(resolve => setTimeout(resolve, 300));
        window.location.assign(url);
        return; // keep the spinner while the browser navigates away
      }
      if (r.done) setDone(r.done);
      setPaying(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Payment couldn't be started. Please try again.");
      setPaying(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-md space-y-4"><section className="rounded-xl border border-border bg-surface p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-match-strong-foreground" />
        <h2 className="mt-3 text-xl font-bold text-ink">{done.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{done.text}</p>
        <Button className="mt-4 w-full" onClick={onDone}>Go to your jobs</Button>
      </section>{done.jobId ? <InterviewSetupCard jobId={done.jobId} /> : null}</div>
    );
  }

  const opts: { id: Method; icon: typeof Ticket; title: string; text: string }[] = [
    { id: "free", icon: FileText, title: pr.posts.free.name, text: "Website only · Free" },
    { id: "standard", icon: Ticket, title: pr.posts.standard.name, text: money(pr.posts.standard.price) },
    { id: "featured", icon: Star, title: pr.posts.featured.name, text: money(pr.posts.featured.price) },
    { id: "credit", icon: Package, title: "Use pack credit", text: `${pr.pack.name} ${money(pr.pack.price)}` },
    { id: "plan", icon: Repeat, title: "Monthly plan", text: `From ${money(Math.min(...pr.monthly.map((m) => m.price)))}/mo` },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink">Choose how to post</h2>
        <p className="mt-1 text-sm text-muted-foreground">Every job post stays live for 30 days.</p>
      </div>
      <div role="radiogroup" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {opts.filter(o => SHOW_UPCOMING || (o.id !== "credit" && o.id !== "plan")).map((o) => (
          <Button variant="outline" key={o.id} type="button" role="radio" aria-checked={method === o.id} onClick={() => { setMethod(o.id); setAgree(false); if (o.id === "free") setHideSalary(false); }}
            className={cn("h-auto items-start justify-start gap-3 whitespace-normal rounded-lg border bg-surface p-4 text-left", method === o.id ? "border-primary ring-2 ring-primary/30" : "border-border")}>
            <o.icon className="mt-0.5 size-5 shrink-0 text-primary" />
            <span><span className="block font-semibold text-ink">{o.title}</span><span className="nums block text-sm text-muted-foreground">{o.text}</span>{o.id === "credit" || o.id === "plan" ? <span className="mt-2 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">Coming soon</span> : null}</span>
          </Button>
        ))}
      </div>

      {method === "free" || method === "standard" || method === "featured" ? (
        <div className="rounded-xl border border-border bg-surface p-4 text-sm">
          <p className="flex items-center font-semibold text-ink">{pr.posts[tier].name} includes{tier === "free" ? <HelpTip text="One free post at a time; salary must be shown" /> : null}</p>
          <ul className="mt-2 grid gap-1 text-foreground sm:grid-cols-2">
            {(tier === "free" ? ["30 days on the website", "Salary range shown", "Full resumes from applicants", "Email alerts for new applicants"] : pr.posts[tier].includes).map((f) => <li key={f}>✓ {f}</li>)}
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

      {method === "credit" ? <div className="max-w-sm"><PackCard selected action={null} /></div> : null}
      {method === "plan" ? (
        <MonthlyCards selected={plan} action={(id) => <Button variant={plan === id ? "default" : "outline"} className="w-full" onClick={() => setPlan(id)}>{plan === id ? "Selected" : "Choose"}</Button>} />
      ) : null}

      {ready ? (
        <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-5">
          <h3 className="font-semibold text-ink">Order summary</h3>
          <dl className="nums mt-4 space-y-2 text-sm">
            <Row k="You get" v={
              method === "credit" ? `${pr.pack.name} · ${pr.pack.posts} Standard posts`
              : method === "plan" && mp ? mp.name
              : `${pr.posts[tier].name} · 30 days`} />
            <Row k="Price" v={method === "plan" && mp ? `${money(price ?? 0)} / month` : price ? money(price) : "Included"} />
            <div className="border-t border-border pt-2"><Row k="Total today" v={livePaid ? money(price ?? 0) : money(0)} bold /></div>
          </dl>
          <label htmlFor="hide-salary" className={cn("mt-3 flex items-start gap-2 text-sm", canHideSalary(tier) ? "text-ink" : "text-muted-foreground")}>
            <Checkbox id="hide-salary" checked={hideSalary} disabled={!canHideSalary(tier)} onCheckedChange={(v) => setHideSalary(v === true)} className="mt-0.5" />
            <span>Hide salary on the listing{canHideSalary(tier) ? "" : " (not available on free posts)"}</span>
            <HelpTip text="Paid posts may hide salary. Job seekers won't see a salary range on a hidden-salary listing; free posts must show it." />
          </label>
          <label htmlFor="agree" className="mt-4 flex items-start gap-2 text-sm text-ink">
            <Checkbox id="agree" checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
            I agree to the terms
          </label>
          <Button size="lg" className="mt-4 w-full" disabled={!agree} loading={paying} loadingText={redirectAmount !== null ? `Redirecting to payment · ${formatCents(redirectAmount)}` : livePaid ? "Opening secure checkout…" : "Saving…"} onClick={() => void pay()}>
            {method === "free" && !freeBlocked ? "Submit for review" : livePaid ? <><CreditCard className="size-4" />Continue to secure payment</> : <><CreditCard className="size-4" />Save as draft</>}
          </Button>
          {livePaid && PAYMENTS_TEST_MODE ? <p className="mt-2 rounded-lg bg-muted px-3 py-2 text-center text-xs text-muted-foreground">{TEST_MODE_NOTICE}</p> : null}
          {method === "credit" || method === "plan" ? <p className="mt-2 text-center text-xs text-muted-foreground">{PAID_DRAFT}. No card is charged.</p> : null}
        </div>
      ) : null}
      <Button variant="ghost" onClick={onBack}>Back to preview</Button>
    </section>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className={cn("text-right text-ink", bold && "font-bold")}>{v}</dd></div>;
}
