import { PlanSection } from "./PlanBilling";
import { track } from "@/lib/site-analytics";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronDown, FileText, LifeBuoy, LockKeyhole, MapPin, Package, Repeat, Rocket, Star, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { postTypeFor, type PostingMethod } from "@/lib/employer-launch";
export { postTypeFor } from "@/lib/employer-launch";
import { canHideSalary, publicPricesQuery, usePricing, type MonthlyPlanId, type PostTier } from "@/config/plans";
import type { PostType } from "@/lib/db/types";
import { confirmPayment, PAYMENTS_TEST_MODE, PROMO_HINT, startCheckout, TEST_MODE_NOTICE, formatCents, type PaidProduct } from "@/lib/payments";
import { dollars, packChoices, packIncludes, perPost, planPostUse, planUsable, postingOptionsQuery, startPackCheckout, submitWithPack, submitWithPlan, submitWithPlanFeatured } from "@/lib/plans";
import { PackSizePicker } from "@/components/employer/PackSizePicker";
import { HelpTip } from "@/components/jobsanytime/HelpTip";
import { submitTrial, trialQuery } from "@/lib/recruiter-trial";
import { InterviewSetupCard } from "@/components/employer/InterviewSetupCard";
import { FreePostOffer } from "@/components/employer/FreePostOffer";
import { FREE_CARD_SUBTITLE, FREE_INCLUDES, TRIAL_NO_PAY_NOTE, TRIAL_TITLE, hideSalaryAllowed, isFreePath, packSavingsCents, showTrialOption } from "@/lib/posting-choice";

type Method = PostingMethod;
export type CheckoutDraft = { method: Method; plan: MonthlyPlanId | null; hideSalary: boolean; agree: boolean };
export type CheckoutResult = { title: string; text: string; jobId?: string };
/** `done` shows the success panel (free / coming-soon methods); `jobId` continues to Stripe checkout. */
export type SubmitOutcome = { done?: CheckoutResult; jobId?: string };

/** Post-a-job checkout: plan / pack post / Free / Standard / Featured from server posting options → summary → saves the job via onSubmit. */
export function PostingCheckout({ userId, jobTitle, jobLocation, hasSalary, hasTrialSalary, onSubmit, onSubmitted, onBeforeRedirect, onDone, onBack, savedSelection, onSelectionChange, returnSearch, onReturnHandled }: {
  userId: string;
  jobTitle?: string;
  jobLocation?: string;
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
  const trialActive = showTrialOption(trialQ.data);
  const optsQ = useQuery(postingOptionsQuery(userId));
  const o = optsQ.data;
  // Nothing is selected until the employer picks an option.
  const [method, setMethod] = useState<Method | null>(savedSelection?.method ?? null);
  const [hideSalary, setHideSalary] = useState(savedSelection?.hideSalary ?? false);
  const [openBenefits, setOpenBenefits] = useState<Record<string, boolean>>({});
  const [agree, setAgree] = useState(savedSelection?.agree ?? false);
  useEffect(() => { if (method) onSelectionChange?.({ method, plan: null, hideSalary, agree }); }, [method, hideSalary, agree]);
  const [done, setDone] = useState<CheckoutResult | null>(null);
  const [buyingPack, setBuyingPack] = useState(false);
  const [packKey, setPackKey] = useState<string | undefined>(undefined);
  const priceRows = useQuery(publicPricesQuery());
  const packs = packChoices(o?.pack.offers, o?.pack.offer);
  const offer = packs.find(p => p.key === packKey) ?? packs[0];
  const packList = packIncludes(priceRows.data, offer?.key, pr.pack.includes);
  const bombRow = priceRows.data?.find(r => r.key === "post_bomb");
  /** Card benefits + AI interviews for Blast / Advanced / Bomb (Bomb comes from its price row, falling back to Advanced). */
  const postInfo = (id: string) => id === "bomb"
    ? { includes: packIncludes(priceRows.data, "post_bomb", pr.posts.featured.includes), interviews: bombRow?.interviews_included ?? pr.posts.featured.interviews }
    : id === "featured" ? { includes: pr.posts.featured.includes, interviews: pr.posts.featured.interviews } : { includes: pr.posts.standard.includes, interviews: pr.posts.standard.interviews };

  const usablePlan = planUsable(o?.plan ?? null);
  const planFeaturedLeft = o?.plan?.featured_left ?? 0;
  const packCredits = o?.pack.credits ?? 0;
  const freeAllowed = o?.free.allowed ?? true;
  // A stale saved choice that the server no longer allows falls back.
  useEffect(() => {
    if (!o) return;
    if ((method === "plan" && !usablePlan) || (method === "planFeatured" && (!usablePlan || planFeaturedLeft <= 0)) || (method === "bomb" && !!o && o.bomb_cents == null) || (method === "credit" && packCredits <= 0) || (method === "free" && !freeAllowed) || (method === "trial" && trialQ.isSuccess && !trialActive)) setMethod(null);
  }, [o, method, usablePlan, planFeaturedLeft, packCredits, freeAllowed, trialActive, trialQ.isSuccess]);

  // Aron Dec 9: the page opens on Advanced ("Most popular") instead of nothing / Free, unless the employer has a plan, pack posts or a trial to use.
  const defaulted = useRef(false);
  useEffect(() => {
    if (defaulted.current || method || savedSelection?.method || returnSearch?.pack || !o || trialQ.isLoading) return;
    defaulted.current = true;
    if (!usablePlan && packCredits <= 0 && !trialActive) setMethod("featured");
  }, [o, method, savedSelection?.method, returnSearch?.pack, usablePlan, packCredits, trialActive, trialQ.isLoading]);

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
          setMethod("credit");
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

  const tier: PostTier = method === "trial" || method === "free" ? "free" : method === "featured" || method === "bomb" || method === "planFeatured" ? "featured" : "standard";
  const freeNoSalary = method === "trial" ? !(hasTrialSalary ?? hasSalary) : method === "free" && !hasSalary;
  const standardCents = o?.standard_cents ?? Math.round(pr.posts.standard.price * 100);
  const featuredCents = o?.featured_cents ?? Math.round(pr.posts.featured.price * 100);
  const bombCents = o?.bomb_cents ?? null;
  const priceCents = method === "standard" ? standardCents : method === "featured" ? featuredCents : method === "bomb" ? bombCents ?? 0 : 0;
  const ready = !!o && !!method && (method === "trial" ? trialActive && !freeNoSalary : !(method === "free" && (freeNoSalary || !freeAllowed)));

  const livePaid = method === "standard" || method === "featured" || method === "bomb";
  const [paying, setPaying] = useState(false);
  const [redirectAmount, setRedirectAmount] = useState<number | null>(null);
  const pay = async () => {
    if (paying || !method) return;
    setPaying(true);
    try {
      const r = await onSubmit({ postType: postTypeFor(method), hideSalary: hideSalaryAllowed(method) && canHideSalary(tier) && hideSalary });
      if (!r) { setPaying(false); return; }
      if (r.jobId && method === "trial") {
        await submitTrial(r.jobId); onSubmitted?.(r.jobId);
        void qc.invalidateQueries({ queryKey: ["employer"] });
        setDone({ title: "Sent for review", text: "Your job will show on the website after review, during your free trial.", jobId: r.jobId });
        setPaying(false); return;
      }
      if (r.jobId && (method === "plan" || method === "planFeatured" || method === "credit")) {
        if (method === "plan") await submitWithPlan(r.jobId); else if (method === "planFeatured") await submitWithPlanFeatured(r.jobId); else await submitWithPack(r.jobId);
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
        let cents: number | null = null;
        const url = await startCheckout(r.jobId, method as PaidProduct, window.location.origin, undefined, (c) => { cents = c; setRedirectAmount(c); });
        track("checkout_started", { product: String(method), kind: "post", job_id: r.jobId, ...(cents !== null ? { cents } : {}) });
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
      const packUrl = await startPackCheckout("/employer/jobs/new?step=payment", undefined, offer?.key);
      track("checkout_started", { product: offer?.key ?? "pack", kind: "pack", ...(offer?.price_cents ? { cents: offer.price_cents } : {}) });
      window.location.assign(packUrl);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Payment couldn't be started. Please try again."); setBuyingPack(false); }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-md space-y-4"><section className="rounded-xl border border-border bg-surface p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-match-strong-foreground" />
        <h2 className="mt-3 text-xl font-bold text-ink">{done.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{done.text}</p>
        <Button className="mt-4 w-full" onClick={onDone}>Go to your jobs</Button>
      </section>{done.jobId && method === "free" && done.title !== "Saved as draft" ? <FreePostOffer jobId={done.jobId} onSkip={onDone} /> : null}{done.jobId ? <InterviewSetupCard jobId={done.jobId} /> : null}</div>
    );
  }

  type Opt = { id: Method; icon: typeof Ticket; title: string; text: string; sub?: string; disabled?: boolean; reason?: ReactNode; tone?: "teal" | "amber"; ribbon?: string };
  const opts: Opt[] = [];
  if (o?.plan) opts.push({ id: "plan", icon: Repeat, title: "Use your plan", text: planPostUse(o.plan.active_posts, o.plan.max_active_posts), disabled: !usablePlan,
    reason: !usablePlan ? <>{o.plan.reason ?? "Your plan can't take another post right now."} <Link to="/employer/billing" hash="plans" className="font-medium text-primary underline">Go to Billing</Link></> : undefined });
  if (o?.plan && o.plan.featured_per_period > 0) opts.push({ id: "planFeatured", icon: Star, title: `Featured from your plan`, text: `${planFeaturedLeft} of ${o.plan.featured_per_period} left this month`, sub: pr.posts.featured.name, disabled: !usablePlan || planFeaturedLeft <= 0,
    ...(usablePlan && planFeaturedLeft <= 0 ? { reason: "You've used this month's Featured posts. They come back when your plan renews." } : {}) });
  if (packCredits > 0) opts.push({ id: "credit", icon: Package, title: "Use a pack post", text: `${packCredits} left`, sub: pr.posts.standard.name });
  opts.push(
    { id: "free", icon: FileText, title: pr.posts.free.name, text: FREE_CARD_SUBTITLE, disabled: !freeAllowed, ...(o && !freeAllowed && o.free.reason ? { reason: o.free.reason } : {}) },
    { id: "standard", icon: Ticket, title: pr.posts.standard.name, text: dollars(standardCents), tone: "teal" },
    { id: "featured", icon: Star, title: pr.posts.featured.name, text: dollars(featuredCents), tone: "amber", ribbon: "Most popular" },
  );
  if (bombCents != null) opts.push({ id: "bomb", icon: Rocket, title: bombRow?.label || "Bombard", text: dollars(bombCents), tone: "amber", ribbon: "Most reach" });
  if (trialActive) opts.push({ id: "trial", icon: FileText, title: TRIAL_TITLE, text: "No card needed", ...(!(hasTrialSalary ?? hasSalary) ? { reason: TRIAL_NO_PAY_NOTE } : {}) });
  const optionCard = (x: Opt) => {
    const selected = method === x.id;
    const paid = x.id === "standard" || x.id === "featured" || x.id === "bomb";
    const info = postInfo(x.id);
    const features = paid ? info.includes : [];
    return <div key={x.id} className="flex min-w-0 flex-col">
      <Button variant="outline" type="button" role="radio" aria-checked={selected} disabled={x.disabled}
        aria-describedby={x.reason ? `posting-reason-${x.id}` : undefined}
        onClick={() => { setMethod(x.id); setAgree(false); if (!hideSalaryAllowed(x.id)) setHideSalary(false); }}
        className={cn("relative h-full min-h-28 w-full items-start justify-start whitespace-normal rounded-lg border-2 p-5 text-left shadow-none transition-colors disabled:opacity-70",
          x.tone === "amber" ? "bg-featured-bg hover:bg-featured-bg" : "bg-surface hover:bg-primary/5",
          selected ? (x.tone === "amber" ? "border-featured ring-2 ring-featured/15" : "border-primary bg-primary/5 ring-2 ring-primary/10") : "border-border hover:border-primary/40")}>
        <span className="block w-full min-w-0">
          <span className="mb-4 flex items-center justify-between gap-2">
            <span className={cn("flex size-9 items-center justify-center rounded-lg", x.tone === "amber" ? "bg-featured/15 text-featured-fg" : "bg-primary/10 text-primary")}><x.icon className="size-5" /></span>
            {x.ribbon ? <span className="rounded border border-featured/30 bg-featured/15 px-2 py-1 text-xs font-semibold text-featured-fg">{x.ribbon}</span> : null}
            <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", selected ? "border-primary bg-primary text-primary-foreground" : "border-input bg-surface")} aria-hidden>{selected ? <Check className="size-3.5" /> : null}</span>
          </span>
          <span className="block text-base font-semibold text-ink">{x.title}</span>
          <span className={cn("nums mt-1 block", paid ? "text-2xl font-bold text-ink" : "text-sm leading-relaxed text-muted-foreground")}>{x.text}{x.sub ? ` · ${x.sub}` : ""}</span>
          {paid ? <>
            <span className="mt-1 block text-xs text-muted-foreground">One-time payment · Post stays live 30 days</span>
            <span className="mt-4 flex items-center gap-2 border-t border-border pt-4 text-sm font-semibold text-ink"><SparklesIcon />{info.interviews} AI interview credits included</span>
            <span className="mt-3 block space-y-2">{(openBenefits[x.id] ? features : features.slice(0, 2)).map((f, i) => <span key={i} className="flex items-start gap-2 text-sm font-normal leading-relaxed text-foreground"><Check className={cn("mt-1 size-3.5 shrink-0", x.tone === "amber" ? "text-featured-fg" : "text-primary")} /><span>{f}</span></span>)}</span>
          </> : null}
        </span>
      </Button>
      {paid ? <BenefitsExtras open={!!openBenefits[x.id]} more={features.length > 2} onToggle={() => setOpenBenefits(s => ({ ...s, [x.id]: !s[x.id] }))} /> : null}
      {x.reason ? <p id={`posting-reason-${x.id}`} className="px-1 pt-2 text-xs leading-relaxed text-muted-foreground">{x.reason}</p> : null}
    </div>;
  };
  const currentPlan = o?.plan ? pr.monthly.find(p => p.id === o.plan?.key) : undefined;
  const includesTitle = method === "trial" ? "Free trial post" : method === "plan" ? `${o?.plan?.label ?? "Plan"} post` : method === "planFeatured" ? `${o?.plan?.label ?? "Plan"} Featured post` : method === "credit" ? `${pr.posts.standard.name} from your pack` : method === "bomb" ? (bombRow?.label || "Bombard") : method ? pr.posts[tier].name : "";
  const includesList: string[] = method === "free" ? [...FREE_INCLUDES]
    : method === "trial" ? ["Website listing only — no WhatsApp or email distribution.", "Shows on the website during your 14-day trial"]
    : method === "plan" ? (currentPlan?.includes.length ? currentPlan.includes : ["30 days on the website"])
    : method === "credit" ? pr.posts.standard.includes
    : method === "bomb" ? postInfo("bomb").includes
    : method === "planFeatured" ? ["Featured placement on the website", ...(currentPlan?.includes.length ? currentPlan.includes : ["30 days on the website"])]
    : method ? pr.posts[tier].includes : [];
  // Aron Dec 9: Blast / Advanced / Bombard first and Free last (right of Bombard); plan, pack and trial options stay on top.
  const postOptions = [...opts.filter(x => x.id === "standard" || x.id === "featured" || x.id === "bomb"), ...opts.filter(x => x.id === "free")];
  const availableOptions = opts.filter(x => x.id !== "standard" && x.id !== "featured" && x.id !== "bomb" && x.id !== "free");

  return (
    <section data-tour="post-packages" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="mb-2 text-xs font-semibold uppercase text-primary">Ready to publish</p><h2 className="text-2xl font-bold text-ink">Choose how to post</h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">Paid and regular free posts stay live for 30 days. Trial posts show during your trial.</p></div>
        <Link to="/help" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary"><LifeBuoy className="size-4" />Need a hand?</Link>
      </div>
      <div className="grid items-start gap-7 min-[1180px]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {method ? <div className="sticky top-20 z-10 flex items-center justify-between gap-3 border-y border-border bg-surface px-3 py-3 min-[1180px]:hidden"><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{includesTitle}</p><p className="nums text-xs text-muted-foreground">{dollars(livePaid ? priceCents : 0)} today</p></div><Button variant="outline" size="sm" className="shrink-0" onClick={() => document.getElementById("posting-order-summary")?.scrollIntoView({ behavior: "instant", block: "start" })}>Review summary<ArrowRight className="size-3.5" /></Button></div> : null}
          {!usablePlan ? <details className="group border-y border-border py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink"><span className="flex items-center gap-2"><Repeat className="size-4 text-primary" />Monthly plans</span><ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" /></summary><div className="pt-5"><PlanSection userId={userId} returnPath="/employer/jobs/new?step=payment" onBeforeRedirect={onBeforeRedirect} /></div></details> : null}
          {optsQ.isLoading ? <div className="grid gap-4 sm:grid-cols-2" aria-label="Loading posting options">{[0, 1, 2, 3].map(i => <div key={i} className="h-40 animate-pulse rounded-lg bg-muted" />)}</div>
          : optsQ.isError ? <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{optsQ.error instanceof Error ? optsQ.error.message : "Posting options couldn't be loaded."} <Button size="sm" variant="outline" className="mt-3" onClick={() => void optsQ.refetch()}>Try again</Button></div>
          : <>
            {availableOptions.length ? <div><h3 className="mb-3 text-sm font-semibold text-ink">Your available options</h3><div role="radiogroup" aria-label="Available posting options" className="grid gap-4 sm:grid-cols-2">{availableOptions.map(optionCard)}</div></div> : null}
            <div><h3 className="mb-3 text-sm font-semibold text-ink">{usablePlan ? "Or pay for this post separately" : "Reach more job seekers"}</h3><div role="radiogroup" aria-label="Posting options" className={cn("grid gap-4 sm:grid-cols-2", postOptions.length === 4 && "2xl:grid-cols-4")}>{postOptions.map(optionCard)}</div></div>
          </>}
          {offer ? (
            <article aria-label={offer.label} className="min-w-0 rounded-lg border-2 border-border bg-surface p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Package className="size-5" aria-hidden /></span>
                {packSavingsCents(standardCents, offer) > 0 ? <span className="rounded border border-success-dot/25 bg-success-bg px-2 py-1 text-xs font-semibold text-success-fg">Save {dollars(packSavingsCents(standardCents, offer))}</span> : null}
              </div>
              <h3 className="text-base font-semibold text-ink">{offer.label}</h3>
              <p className="nums mt-1 text-2xl font-bold text-ink">{dollars(offer.price_cents)}</p>
              <p className="nums mt-1 text-xs text-muted-foreground">{perPost(offer)} per post · One-time payment</p>
              <div className="mt-3"><PackSizePicker packs={packs} value={offer.key} onChange={setPackKey} /></div>
              <div className="mt-4 border-t border-border pt-4">
                {packList.length ? <ul className="grid gap-2 text-sm leading-relaxed text-foreground sm:grid-cols-2">{(openBenefits['pack'] ? packList : packList.slice(0, 2)).map(f => <li key={f} className="flex items-start gap-2"><Check className="mt-1 size-3.5 shrink-0 text-primary" aria-hidden /><span>{f}</span></li>)}</ul> : null}
                <BenefitsExtras open={!!openBenefits['pack']} more={packList.length > 2} onToggle={() => setOpenBenefits(s => ({ ...s, pack: !s['pack'] }))} />
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">Posts never expire</p>
                  <Button variant="outline" className="min-h-11 gap-2 whitespace-normal border-primary/40 text-primary hover:bg-primary/5" loading={buyingPack} loadingText="Opening secure checkout…" onClick={() => void buyPack()}>Buy {offer.label}<ArrowRight className="size-4 shrink-0" /></Button>
                </div>
              </div>
            </article>
          ) : null}
          <Button variant="ghost" className="gap-2" onClick={onBack}><ArrowLeft className="size-4" />Back to preview</Button>
        </div>
        <aside data-tour="post-summary" id="posting-order-summary" className="min-w-0 scroll-mt-24 space-y-5 min-[1180px]:sticky min-[1180px]:top-24" aria-label="Your posting summary">
          <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-card">
            <div className="border-b border-border bg-primary/5 p-5"><p className="text-xs font-semibold uppercase text-primary">Your job post</p><h3 className="mt-2 break-words text-lg font-semibold text-ink">{jobTitle || "Your job"}</h3>{jobLocation ? <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" /><span className="break-words">{jobLocation}</span></p> : null}<Button variant="link" className="mt-2 h-auto p-0 text-xs" onClick={onBack}>Review job preview<ArrowRight className="size-3" /></Button></div>
            <div className="p-5"><h3 className="font-semibold text-ink">Order summary</h3>
              {method ? <><dl className="nums mt-4 space-y-3 text-sm"><Row k="Selected option" v={includesTitle} /><Row k="Listing duration" v={method === "trial" ? "During your trial" : "30 days"} /><Row k="Price" v={method === "plan" || method === "planFeatured" || method === "credit" ? "Included" : dollars(priceCents)} /><div className="border-t border-border pt-4"><Row k="Total today" v={dollars(livePaid ? priceCents : 0)} bold /></div></dl>
                {method !== "standard" && method !== "featured" ? <ul className="mt-4 space-y-2 border-t border-border pt-4 text-sm text-foreground">{includesList.map(f => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{f}</li>)}</ul> : null}
              </> : <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Choose a posting option to see your total.</p>}
              {method === "free" && freeAllowed && freeNoSalary ? <div role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">Free posts need a salary range. Go back and add a minimum and maximum salary.<Button variant="link" className="mt-2 h-auto p-0" onClick={onBack}>Back to preview</Button></div> : null}
              {ready && !isFreePath(method) ? <div className="mt-5 space-y-4 border-t border-border pt-4"><label htmlFor="hide-salary" className="flex items-start gap-2.5 text-sm text-ink"><Checkbox id="hide-salary" checked={hideSalary} onCheckedChange={v => setHideSalary(v === true)} className="mt-0.5" /><span>Hide salary on the listing</span><HelpTip text="Paid posts may hide salary. Job seekers won't see a salary range on a hidden-salary listing; free posts must show it." /></label><label htmlFor="agree" className="flex items-start gap-2.5 text-sm text-ink"><Checkbox id="agree" checked={agree} onCheckedChange={v => setAgree(v === true)} className="mt-0.5" /><span>I agree to the <Link to="/terms" target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="font-medium text-primary underline">terms</Link></span></label></div> : null}
              <Button size="lg" className="mt-5 min-h-12 w-full whitespace-normal" disabled={!ready || (!isFreePath(method) && !agree)} loading={paying} loadingText={redirectAmount !== null ? `Redirecting to payment · ${formatCents(redirectAmount)}` : livePaid ? "Opening secure checkout…" : "Submitting…"} onClick={() => void pay()}>{isFreePath(method) ? method === "trial" ? "Post with your trial" : "Post free" : livePaid ? <><LockKeyhole className="size-4 shrink-0" />Continue to secure payment</> : method ? "Submit for review" : "Choose an option"}</Button>
              {ready && isFreePath(method) ? <p className="mt-3 text-center text-xs text-muted-foreground">By posting, you agree to the <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-primary underline">terms</Link>.</p> : null}
              {livePaid ? <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">{PROMO_HINT}</p> : null}
              {livePaid && PAYMENTS_TEST_MODE ? <p className="mt-3 rounded bg-muted p-3 text-xs leading-relaxed text-muted-foreground">{TEST_MODE_NOTICE}</p> : null}
            </div>
          </div>
          <div className="px-1"><h3 className="text-sm font-semibold text-ink">What happens next</h3><ol className="mt-3 space-y-3 text-sm text-muted-foreground"><li className="flex gap-2.5"><span className="nums flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">1</span>We review your post before it goes live.</li><li className="flex gap-2.5"><span className="nums flex size-5 shrink-0 items-center justify-center rounded-full bg-success-bg text-xs font-semibold text-success-fg">2</span>{method === "trial" ? "Your job goes live during your free trial." : "Once approved, your job is live for 30 days."}</li></ol></div>
        </aside>
      </div>
    </section>
  );
}

function SparklesIcon() { return <CheckCircle2 className="size-4 shrink-0 text-primary" />; }
function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className="flex justify-between gap-4"><dt className={cn("shrink-0", bold ? "font-semibold text-ink" : "text-muted-foreground")}>{k}</dt><dd className={cn("min-w-0 break-words text-right text-ink", bold && "text-xl font-bold")}>{v}</dd></div>;
}

/** Client mockup: TorahAnytime note + "View all benefits" toggle under paid cards (kept outside the radio card button). */
const PROCEEDS_NOTE = "10% of our profits go to TorahAnytime";
function BenefitsExtras({ open, more, onToggle }: { open: boolean; more: boolean; onToggle: () => void }) {
  return <div className="mt-2 space-y-2">
    <p className="rounded-md bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary">{PROCEEDS_NOTE}</p>
    {more ? <Button type="button" variant="ghost" size="sm" className="w-full text-primary" aria-expanded={open} onClick={onToggle}>{open ? "Hide benefits" : "View all benefits"}</Button> : null}
  </div>;
}
