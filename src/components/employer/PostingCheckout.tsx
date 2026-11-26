import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CreditCard, FileText, Package, Repeat, Star, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { postTypeFor, type PostingMethod } from "@/lib/employer-launch";
export { postTypeFor } from "@/lib/employer-launch";
import { canHideSalary, usePricing, type MonthlyPlanId, type PostTier } from "@/config/plans";
import type { PostType } from "@/lib/db/types";
import { confirmPayment, PAYMENTS_TEST_MODE, PROMO_HINT, startCheckout, TEST_MODE_NOTICE, formatCents, type PaidProduct } from "@/lib/payments";
import { dollars, perPost, planPostUse, planUsable, postingOptionsQuery, startPackCheckout, submitWithPack, submitWithPlan } from "@/lib/plans";
import { HelpTip } from "@/components/jobsanytime/HelpTip";
import { submitTrial, trialQuery } from "@/lib/recruiter-trial";
import { InterviewSetupCard } from "@/components/employer/InterviewSetupCard";

type Method = PostingMethod;
export type CheckoutDraft = { method: Method; plan: MonthlyPlanId | null; hideSalary: boolean; agree: boolean };
export type CheckoutResult = { title: string; text: string; jobId?: string };
/** `done` shows the success panel (free / coming-soon methods); `jobId` continues to Stripe checkout. */
export type SubmitOutcome = { done?: CheckoutResult; jobId?: string };

/** Post-a-job checkout: plan / pack post / Free / Standard / Featured from server posting options → summary → saves the job via onSubmit. */
export function PostingCheckout({ userId, hasSalary, hasTrialSalary, onSubmit, onSubmitted, onBeforeRedirect, onDone, onBack, savedSelection, onSelectionChange, returnSearch, onReturnHandled }: {
  userId: string;
  hasSalary: boolean;
  hasTrialSalary?: boolean;
  /** Kept for compatibility; the server's free.allowed decides now. */
  freeBlocked?: boolean;
  onSubmit: (o: { postType: PostType; hideSalary: boolean }) => Promise<SubmitOutcome | null>;
  /** Called after a plan/pack submit succeeded (no Stripe step). */
  onSubmitted?: (jobId: string) => void;
  /** Persist the draft before leaving for Stripe. */
  onBeforeRedirect?: () => void;
  onDone: () => void;
  onBack: () => void;
  savedSelection?: CheckoutDraft;
  onSelectionChange?: (value: CheckoutDraft) => void;
  returnSearch?: { pack?: string; session_id?: string };
  onReturnHandled?: () => void;
}) {
  const pr = usePricing();
  const qc = useQueryClient();
  const trialQ = useQuery(trialQuery(userId));
  const trialActive = trialQ.data?.active === true;
  const optsQ = useQuery(postingOptionsQuery(userId));
  const o = optsQ.data;
  const [method, setMethod] = useState<Method>(savedSelection?.method ?? "free");
  const [hideSalary, setHideSalary] = useState(savedSelection?.hideSalary ?? false);
  const [agree, setAgree] = useState(savedSelection?.agree ?? false);
  const [picked, setPicked] = useState(!!savedSelection && savedSelection.method !== "free");
  useEffect(() => { onSelectionChange?.({ method, plan: null, hideSalary, agree }); }, [method, hideSalary, agree]);
  const [done, setDone] = useState<CheckoutResult | null>(null);
  const [buyingPack, setBuyingPack] = useState(false);

  const usablePlan = planUsable(o?.plan ?? null);
  const packCredits = o?.pack.credits ?? 0;
  const freeAllowed = o?.free.allowed ?? true;
  // Default selection: usable plan, else pack, else keep the saved choice.
  useEffect(() => {
    if (!o || picked) return;
    if (usablePlan) setMethod("plan");
    else if (packCredits > 0) setMethod("credit");
    else if (!freeAllowed) setMethod("standard");
  }, [o, picked, usablePlan, packCredits, freeAllowed]);
  // A stale saved choice that the server no longer allows falls back.
  useEffect(() => {
    if (!o) return;
    if (method === "plan" && !usablePlan) setMethod(packCredits > 0 ? "credit" : "standard");
    else if (method === "credit" && packCredits <= 0) setMethod(usablePlan ? "plan" : "standard");
    else if (method === "free" && !freeAllowed) setMethod(usablePlan ? "plan" : packCredits > 0 ? "credit" : "standard");
  }, [o, method, usablePlan, packCredits, freeAllowed]);

  // Back from Stripe after buying a pack.
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current || !returnSearch?.pack) return;
    handled.current = true;
    if (returnSearch.pack === "canceled") { toast.info("Checkout canceled – nothing was charged"); onReturnHandled?.(); return; }
    if (returnSearch.pack === "success" && returnSearch.session_id) {
      confirmPayment(returnSearch.session_id, { maxAttempts: 10 })
        .then((r) => {
          const qty = (r as { receipt?: { quantity?: number } } | null)?.receipt?.quantity ?? o?.pack.offer?.quantity ?? pr.pack.posts;
          toast.success(`${qty} posts added`);
          setPicked(true); setMethod("credit");
        })
        .catch((e) => toast.error(e instanceof Error ? e.message : "We couldn't confirm your payment. Please try again."))
        .finally(() => {
          void qc.invalidateQueries({ queryKey: ["employer", "posting-options", userId] });
          void qc.invalidateQueries({ queryKey: ["employer", "plan", userId] });
          void qc.invalidateQueries({ queryKey: ["employer", "billing", userId] });
          onReturnHandled?.();
        });
    } else onReturnHandled?.();
  }, [returnSearch?.pack, returnSearch?.session_id]);

  const tier: PostTier = method === "trial" || method === "free" ? "free" : method === "featured" ? "featured" : "standard";
  const freeNoSalary = method === "trial" ? !(hasTrialSalary ?? hasSalary) : method === "free" && !hasSalary;
  const standardCents = o?.standard_cents ?? Math.round(pr.posts.standard.price * 100);
  const featuredCents = o?.featured_cents ?? Math.round(pr.posts.featured.price * 100);
  const priceCents = method === "standard" ? standardCents : method === "featured" ? featuredCents : 0;
  const ready = !!o && (method === "trial" ? trialActive && !freeNoSalary : !(method === "free" && (freeNoSalary || !freeAllowed)));

  const livePaid = method === "standard" || method === "featured";
  const [paying, setPaying] = useState(false);
  const [redirectAmount, setRedirectAmount] = useState<number | null>(null);
  const pay = async () => {
    if (paying) return;
    setPaying(true);
    try {
      const r = await onSubmit({ postType: postTypeFor(method), hideSalary: canHideSalary(tier) && hideSalary });
      if (!r) { setPaying(false); return; }
      if (r.jobId && method === "trial") {
        await submitTrial(r.jobId); onSubmitted?.(r.jobId);
        void qc.invalidateQueries({ queryKey: ["employer"] });
        setDone({ title: "Sent for review", text: "Your job will show on the website after review, during your free trial.", jobId: r.jobId });
        setPaying(false); return;
      }
      if (r.jobId && (method === "plan" || method === "credit")) {
        if (method === "plan") await submitWithPlan(r.jobId); else await submitWithPack(r.jobId);
        onSubmitted?.(r.jobId);
        void qc.invalidateQueries({ queryKey: ["employer", "posting-options", userId] });
        void qc.invalidateQueries({ queryKey: ["employer", "plan", userId] });
        toast.success("Submitted – waiting for approval");
        setDone({ title: "Submitted – waiting for approval", text: "We'll check your post and put it live soon. It stays up for 30 days once approved.", jobId: r.jobId });
        setPaying(false);
        return;
      }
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
  const buyPack = async () => {
    setBuyingPack(true);
    try {
      onBeforeRedirect?.();
      window.location.assign(await startPackCheckout("/employer/jobs/new?step=payment"));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Payment couldn't be started. Please try again."); setBuyingPack(false); }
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

  type Opt = { id: Method; icon: typeof Ticket; title: string; text: string; sub?: string; disabled?: boolean; reason?: ReactNode };
  const opts: Opt[] = [];
  if (o?.plan) opts.push({ id: "plan", icon: Repeat, title: "Use your plan", text: planPostUse(o.plan.active_posts, o.plan.max_active_posts), disabled: !usablePlan,
    reason: !usablePlan ? <>{o.plan.reason ?? "Your plan can't take another post right now."} <Link to="/employer/billing" hash="plans" className="font-medium text-primary underline">Go to Billing</Link></> : undefined });
  if (packCredits > 0) opts.push({ id: "credit", icon: Package, title: "Use a pack post", text: `${packCredits} left`, sub: "Standard post" });
  opts.push(
    { id: "free", icon: FileText, title: pr.posts.free.name, text: "Website only · Free", disabled: !freeAllowed, ...(o && !freeAllowed && o.free.reason ? { reason: o.free.reason } : {}) },
    { id: "standard", icon: Ticket, title: pr.posts.standard.name, text: dollars(standardCents) },
    { id: "featured", icon: Star, title: pr.posts.featured.name, text: dollars(featuredCents) },
  );
  if (trialActive) opts.push({ id: "trial", icon: FileText, title: "Post with free trial (website only)", text: "Pay must be shown · No card needed" });
  const offer = o?.pack.offer;
  const optionCard = (x: Opt) => <div key={x.id} className="space-y-1">
    <Button variant="outline" type="button" role="radio" aria-checked={method === x.id} disabled={x.disabled} onClick={() => { setPicked(true); setMethod(x.id); setAgree(false); if (x.id === "free" || x.id === "trial") setHideSalary(false); }}
      className={cn("h-auto w-full items-start justify-start gap-3 whitespace-normal rounded-lg border bg-surface p-4 text-left", method === x.id ? "border-primary ring-2 ring-primary/30" : "border-border")}>
      <x.icon className="mt-0.5 size-5 shrink-0 text-primary" />
      <span><span className="block font-semibold text-ink">{x.title}</span><span className="nums block text-sm text-muted-foreground">{x.text}{x.sub ? ` · ${x.sub}` : ""}</span></span>
    </Button>
    {x.reason ? <p className="px-1 text-xs text-muted-foreground">{x.reason}</p> : null}
  </div>;
  const separatePaid = usablePlan ? opts.filter(x => x.id === "standard" || x.id === "featured") : [];
  const firstOptions = usablePlan ? opts.filter(x => x.id !== "standard" && x.id !== "featured") : opts;

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink">Choose how to post</h2>
        <p className="mt-1 text-sm text-muted-foreground">Paid and regular free posts stay live for 30 days. Trial posts show during your trial.</p>
      </div>
      {optsQ.isLoading ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map(i => <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />)}</div>
      : optsQ.isError ? <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{optsQ.error instanceof Error ? optsQ.error.message : "Posting options couldn't be loaded."} <Button size="sm" variant="outline" className="ml-2" onClick={() => void optsQ.refetch()}>Try again</Button></div>
      : (
        <>
          <div role="radiogroup" aria-label="How to post" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{firstOptions.map(optionCard)}</div>
          {separatePaid.length ? <div className="mt-5"><p className="mb-2 text-sm font-semibold text-ink">Or pay for this post separately</p><div role="radiogroup" aria-label="Pay for this post separately" className="grid gap-3 sm:grid-cols-2">{separatePaid.map(optionCard)}</div></div> : null}
        </>
      )}
      {offer ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <Button variant="link" className="h-auto p-0" loading={buyingPack} loadingText="Opening secure checkout…" onClick={() => void buyPack()}>
            Buy a {offer.label} – {dollars(offer.price_cents)} ({perPost(offer)} per post, posts never expire)
          </Button>
          <Link to="/employer/billing" hash="plans" className="text-muted-foreground underline hover:text-ink">See monthly plans</Link>
        </div>
      ) : null}

      {method === "free" || method === "standard" || method === "featured" ? (
        <div className="rounded-xl border border-border bg-surface p-4 text-sm">
          <p className="flex items-center font-semibold text-ink">{pr.posts[tier].name} includes{tier === "free" ? <HelpTip text="One free post at a time; salary must be shown" /> : null}</p>
          <ul className="mt-2 grid gap-1 text-foreground sm:grid-cols-2">
            {(tier === "free" ? ["30 days on the website", "Salary range shown", "Full resumes from applicants", "Email alerts for new applicants"] : pr.posts[tier].includes).map((f) => <li key={f}>✓ {f}</li>)}
          </ul>
        </div>
      ) : null}

      {(method === "free" && freeAllowed || method === "trial") && freeNoSalary ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-ink">Free and trial posts need a salary range. Go back and add a minimum and maximum salary.</p>
      ) : null}

      {ready ? (
        <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-5">
          <h3 className="font-semibold text-ink">Order summary</h3>
          <dl className="nums mt-4 space-y-2 text-sm">
            <Row k="You get" v={method === "trial" ? "Website only · During your trial" : method === "plan" && o?.plan ? `${o.plan.label} plan post · 30 days` : method === "credit" ? `${pr.posts.standard.name} from your pack · 30 days` : `${pr.posts[tier].name} · 30 days`} />
            <Row k="Price" v={method === "plan" || method === "credit" ? "Included" : priceCents ? dollars(priceCents) : dollars(0)} />
            <div className="border-t border-border pt-2"><Row k="Total today" v={dollars(livePaid ? priceCents : 0)} bold /></div>
          </dl>
          <label htmlFor="hide-salary" className={cn("mt-3 flex items-start gap-2 text-sm", canHideSalary(tier) ? "text-ink" : "text-muted-foreground")}>
            <Checkbox id="hide-salary" checked={hideSalary} disabled={!canHideSalary(tier)} onCheckedChange={(v) => setHideSalary(v === true)} className="mt-0.5" />
            <span>Hide salary on the listing{canHideSalary(tier) ? "" : " (not available on free posts)"}</span>
            <HelpTip text="Paid posts may hide salary. Job seekers won't see a salary range on a hidden-salary listing; free posts must show it." />
          </label>
          <label htmlFor="agree" className="mt-4 flex items-start gap-2 text-sm text-ink">
            <Checkbox id="agree" checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
            <span>I agree to the <Link to="/terms" target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="font-medium text-primary underline">terms</Link></span>
          </label>
          <Button size="lg" className="mt-4 w-full" disabled={!agree} loading={paying} loadingText={redirectAmount !== null ? `Redirecting to payment · ${formatCents(redirectAmount)}` : livePaid ? "Opening secure checkout…" : "Submitting…"} onClick={() => void pay()}>
            {livePaid ? <><CreditCard className="size-4" />Continue to secure payment</> : "Submit for review"}
          </Button>
          {livePaid ? <p className="mt-2 text-center text-xs text-muted-foreground">{PROMO_HINT}</p> : null}
          {livePaid && PAYMENTS_TEST_MODE ? <p className="mt-2 rounded-lg bg-muted px-3 py-2 text-center text-xs text-muted-foreground">{TEST_MODE_NOTICE}</p> : null}
        </div>
      ) : null}
      <Button variant="ghost" onClick={onBack}>Back to preview</Button>
    </section>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className={cn("text-right text-ink", bold && "font-bold")}>{v}</dd></div>;
}
