import { usePricing } from "@/config/plans";
import { track } from "@/lib/site-analytics";
import { AgencyVerificationDialog } from "./AgencyVerificationDialog";
import { agencyVerificationQuery, planCardLabel, planCardTerms, planStartLabel, planTrialBadge, planTrialTerms } from "@/lib/package-access";
import { createPlanCheckout, packChoices, packIncludes } from "@/lib/plans";
import { PackSizePicker } from "./PackSizePicker";
import { packSavingsCents } from "@/lib/posting-choice";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Check, Package, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { confirmPayment, isPaymentPending, PAYMENT_PROCESSING, PAYMENTS_TEST_MODE, TEST_MODE_NOTICE } from "@/lib/payments";
import { publicPricesQuery } from "@/config/plans";
import {
  cancelPlan, dollars, employerPlanQuery, openBillingPortal, packHistoryText, planProblem, planStatusLabel, resumePlan, shortDate, signed,
  startPackCheckout, syncPlan, type CurrentPlan, type EmployerPlan, type PlanOffer,
} from "@/lib/plans";
import { cn } from "@/lib/utils";

export type BillingReturn = { plan?: string; pack?: string; portal?: string; session_id?: string };
const errText = (e: unknown) => e instanceof Error ? e.message : "Something went wrong. Please try again.";

/** Handles Stripe returns (plan/pack/portal) and the background plan sync. */
export function useBillingReturn(userId: string, search: BillingReturn) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const handled = useRef(false);
  const refetch = () => {
    void qc.invalidateQueries({ queryKey: ["employer", "plan", userId] });
    void qc.invalidateQueries({ queryKey: ["employer", "billing", userId] });
    void qc.invalidateQueries({ queryKey: ["employer", "posting-options", userId] });
  };
  useEffect(() => {
    if (handled.current) return;
    const kind = search.plan ? "plan" : search.pack ? "pack" : search.portal ? "portal" : null;
    if (!kind) return;
    handled.current = true;
    const clean = () => void navigate({ to: "/employer/billing", search: {}, hash: "plans", replace: true });
    const value = search.plan ?? search.pack ?? search.portal;
    if (kind === "portal") { void syncPlan().catch(() => {}).finally(() => { refetch(); clean(); }); return; }
    if (value === "canceled") { toast.info("Checkout canceled – nothing was charged"); clean(); return; }
    if (value === "success" && search.session_id) {
      (toast.loading(PAYMENT_PROCESSING, { id: "payment-processing" }), confirmPayment(search.session_id))
        .then(async (r) => {
          const receipt = (r as { receipt?: { label?: string; quantity?: number; amount_cents?: number; key?: string } } | null)?.receipt;
          // Aron #17: plan and pack payments return here, not to the payment page, so count them here too.
          // payment_completed is sent by the database when the payment turns paid (counts even if the buyer never comes back).
          track("payment_confirmed_page", { kind, product: receipt?.key ?? receipt?.label ?? kind });
          if (kind === "plan") {
            const fresh = await qc.fetchQuery(employerPlanQuery(userId)).catch(() => null);
            toast.success(`Your ${fresh?.plan?.label ?? receipt?.label ?? "monthly"} plan is active`);
          } else toast.success(`${receipt?.quantity ?? 3} posts added`);
        })
        .catch((e) => isPaymentPending(e) ? toast.info(e.message, { duration: 15000 }) : toast.error(errText(e)))
        .finally(() => { toast.dismiss("payment-processing"); refetch(); clean(); });
    } else clean();
  }, [search.plan, search.pack, search.portal, search.session_id]);
}

export function PlanProblemBanner({ userId }: { userId: string }) {
  const q = useQuery(employerPlanQuery(userId));
  const [busy, setBusy] = useState(false);
  if (!q.data?.plan || !planProblem(q.data.plan.status)) return null;
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-ink sm:flex-row sm:items-center sm:justify-between">
      <p className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />Your last plan payment didn't go through. Update your card to keep posting with your plan.</p>
      <Button size="sm" loading={busy} loadingText="Opening…" onClick={async () => { setBusy(true); try { window.location.assign(await openBillingPortal()); } catch (e) { toast.error(errText(e)); setBusy(false); } }}>Update card</Button>
    </div>
  );
}

export function PlanSection({ userId, returnPath, onBeforeRedirect }: { userId: string; returnPath?: string; onBeforeRedirect?: (() => void) | undefined }) {
  const q = useQuery(employerPlanQuery(userId));
  const synced = useRef(false);
  const qc = useQueryClient();
  useEffect(() => {
    if (synced.current || !q.data?.plan) return;
    synced.current = true;
    void syncPlan().then(() => qc.invalidateQueries({ queryKey: ["employer", "plan", userId] })).catch(() => {});
  }, [q.data?.plan, qc, userId]);
  return (
    <section data-tour="billing-plan" id="plans" className="scroll-mt-24 space-y-3">
      <h2 className="text-lg font-semibold text-ink">Plan</h2>
      {q.isLoading ? <TableSkeleton rows={2} /> : q.isError || !q.data ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{errText(q.error)} <Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>Try again</Button></div>
      ) : q.data.plan ? <ActivePlan plan={q.data.plan} userId={userId} /> : <>
        {/* Aron #47: say plainly what the current status is before the offers. */}
        <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-ink">
          <span className="font-semibold">Current plan: none.</span>{" "}
          {q.data.last_plan ? `Your ${q.data.last_plan.label} plan ended${q.data.last_plan.ended_at ? ` on ${shortDate(q.data.last_plan.ended_at)}` : ""}. ` : ""}
          You pay per post. A card saved with our payment provider is only kept for checkout and is never charged without a purchase; to remove it, email support@jobsanytime.net.
        </p>
        <PlanOffers data={q.data} userId={userId} returnPath={returnPath} onBeforeRedirect={onBeforeRedirect} />
      </>}
    </section>
  );
}

function Bar({ label, used, max }: { label: string; used: number; max: number | null }) {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between gap-2 text-sm"><span className="text-ink">{label}</span><span className="nums text-muted-foreground">{max == null ? "Unlimited" : `${used} of ${max}`}</span></div>
      {max != null ? <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={used}><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div> : null}
    </div>
  );
}

function ActivePlan({ plan, userId }: { plan: CurrentPlan; userId: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const problem = planProblem(plan.status);
  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try { await fn(); toast.success(ok); await qc.invalidateQueries({ queryKey: ["employer", "plan", userId] }); }
    catch (e) { toast.error(errText(e)); }
    finally { setBusy(null); setConfirmCancel(false); }
  };
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-lg font-semibold text-ink">
            <Repeat className="size-5 text-primary" aria-hidden />{plan.label}
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", problem ? "bg-destructive/10 text-destructive" : plan.cancel_at_period_end ? "bg-featured/15 text-ink" : "bg-match-strong text-match-strong-foreground")}>{planStatusLabel(plan)}</span>
            {plan.test_mode ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Test</span> : null}
          </p>
          {plan.given ? <p className="mt-1 text-sm text-ink">Set up by JobsAnytime</p> : <p className="nums mt-1 text-sm text-ink">{dollars(plan.price_cents)} per month</p>}
          <p className="mt-0.5 text-sm text-muted-foreground">{plan.status === "trialing" ? `Free trial · first payment on ${shortDate(plan.current_period_end)}` : plan.cancel_at_period_end ? `Ends on ${shortDate(plan.current_period_end)}` : `Renews on ${shortDate(plan.current_period_end)}`}</p>
        </div>
      </div>
      <div className="mt-5 space-y-4">
        <Bar label="Active posts" used={plan.active_posts} max={plan.max_active_posts} />
        {plan.featured_per_period > 0 ? <Bar label="Featured posts this month" used={plan.featured_per_period - plan.featured_left} max={plan.featured_per_period} /> : null}
        <div>
          <Bar label="Interviews this month" used={plan.interviews_used} max={plan.interviews_included} />
          {plan.voice_free ? <p className="mt-1 text-xs text-muted-foreground">Voice interviews are free on your plan</p> : null}
        </div>
        {plan.whatsapp_jobs_per_day ? <p className="text-sm text-ink">WhatsApp: {plan.whatsapp_jobs_per_day} {plan.whatsapp_jobs_per_day === 1 ? "job" : "jobs"} a day</p> : null}
      </div>
      {plan.given ? <p className="mt-5 text-xs text-muted-foreground">To renew or change this plan, contact support.</p> : <>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="outline" loading={busy === "portal"} loadingText="Opening…" onClick={async () => { setBusy("portal"); try { window.location.assign(await openBillingPortal()); } catch (e) { toast.error(errText(e)); setBusy(null); } }}>Update card and invoices</Button>
        {plan.cancel_at_period_end
          ? <Button loading={busy === "resume"} loadingText="Saving…" onClick={() => void run("resume", resumePlan, "Your plan will keep renewing")}>Keep my plan</Button>
          : <Button data-tour="billing-cancel" variant="outline" onClick={() => setConfirmCancel(true)}>Cancel plan</Button>}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">To change plans, contact support.</p>
      </>}
      <Dialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel your plan?</DialogTitle>
            <DialogDescription>Your plan stays active until {shortDate(plan.current_period_end)}. Posts already live stay up until they end.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmCancel(false)}>Keep my plan</Button>
            <Button variant="destructive" loading={busy === "cancel"} loadingText="Canceling…" onClick={() => void run("cancel", cancelPlan, "Your plan will end at the end of this period")}>Cancel plan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PlanOffers({ data, userId, returnPath, onBeforeRedirect }: { data: EmployerPlan; userId: string; returnPath: string | undefined; onBeforeRedirect: (() => void) | undefined }) {
  const pricing = usePricing();
  const publicPrices = useQuery(publicPricesQuery());
  const verification = useQuery(agencyVerificationQuery(userId));
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [openBenefits, setOpenBenefits] = useState<Record<string, boolean>>({});
  const offers = data.offers.plans.map(p => {
    const live = pricing.monthly.find(m => m.id === p.key);
    return { ...p, label: live?.name || p.label, price_cents: p.price_cents /* server price: list or this company's custom price (B5) */, features: live?.name ? live.includes : p.features, max_active_posts: live?.name ? live.maxActivePosts : p.max_active_posts, interviews_included: live?.name ? live.interviews : p.interviews_included, whatsapp_jobs_per_day: live?.name ? live.whatsappJobsPerDay : p.whatsapp_jobs_per_day, trial_days: data.last_plan ? 0 : (live?.name ? live.trialDays : p.trial_days), verified_only: live?.name ? live.verifiedOnly : p.verified_only };
  });
  const [chosen, setChosen] = useState<PlanOffer | null>(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const go = async () => {
    if (!chosen) return;
    setBusy(true);
    try {
      if (checkoutUrl) { onBeforeRedirect?.(); window.location.assign(checkoutUrl); return; }
      const result = await createPlanCheckout(chosen.key, returnPath ?? "/employer/billing");
      if (result?.needs_verification) { setChosen(null); setVerifyOpen(true); setBusy(false); return; }
      if (!result?.url) throw new Error("Payment couldn't be started. Please try again.");
      if (chosen.trial_days > 0 && result.trial_days === 0) {
        setChosen({ ...chosen, trial_days: 0 }); setCheckoutUrl(result.url); setAgree(false); setBusy(false); return;
      }
      track("checkout_started", { product: chosen.key, kind: "plan", cents: chosen.price_cents });
      onBeforeRedirect?.(); window.location.assign(result.url);
    } catch (e) { toast.error(errText(e)); setBusy(false); }
  };
  if (publicPrices.isLoading) return <TableSkeleton rows={3} />;
  if (publicPrices.error) return <p role="alert" className="text-sm text-destructive">{publicPrices.error.message} <Button variant="outline" size="sm" onClick={() => void publicPrices.refetch()}>Try again</Button></p>;
  return (
    <div className="space-y-3">
      {data.last_plan ? <p className="text-sm text-muted-foreground">Your {data.last_plan.label} plan ended on {shortDate(data.last_plan.ended_at)}.</p> : null}
      {!data.offers.plans.length ? <p className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted-foreground">No monthly plans are available right now.</p> : (
        <div className="grid gap-4 md:grid-cols-3">
          {offers.map((p) => (
            <div key={p.key} className={cn("plan-offer flex min-w-0 flex-col rounded-lg border p-5", p.key === "recruiter_agency" ? "plan-premium" : p.key === "recruiter_pro" ? "plan-agency" : "plan-employer")}>
              <div className="mb-3 flex flex-wrap gap-1.5">{p.key === "recruiter_pro" ? <span className="rounded bg-featured px-2 py-1 text-xs font-semibold text-featured-foreground">Most popular</span> : null}{p.trial_days > 0 ? <span className="rounded border border-current px-2 py-1 text-xs">{planTrialBadge(p.trial_days)}</span> : null}{p.verified_only ? <span className="rounded border border-current px-2 py-1 text-xs">Verified agencies</span> : null}</div>
              <h3 className="text-lg font-semibold text-ink">{p.label}</h3>
              <p className="nums mt-2 text-3xl font-bold text-ink">{dollars(p.price_cents)}<span className="text-sm font-normal text-muted-foreground"> / month</span></p>
              <ul className="mt-4 space-y-2 text-sm text-foreground">
                {(openBenefits[p.key] ? p.features : p.features.slice(0, 2)).map((f, index) => <li key={index} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{f}</li>)}
              </ul>
              {p.features.length > 2 ? <Button variant="ghost" size="sm" className="mt-2 w-full text-primary" aria-expanded={!!openBenefits[p.key]} onClick={() => setOpenBenefits(s => ({ ...s, [p.key]: !s[p.key] }))}>{openBenefits[p.key] ? "Hide benefits" : "View all benefits"}</Button> : null}
              <div className="flex-1" />
              {p.verified_only && verification.data?.status === "rejected" && verification.data.admin_note ? <p className="mt-3 text-sm text-destructive">{verification.data.admin_note}</p> : null}
              {p.verified_only && verification.data?.status === "requested" ? <p className="mt-3 text-sm">We're reviewing your agency. You can start the plan as soon as it's approved.</p> : null}
              <Button className="mt-4 w-full" disabled={!data.can_buy_plan || (p.verified_only && (!verification.data || verification.data.status === "requested"))} onClick={() => { if (p.verified_only && verification.data?.status !== "verified") setVerifyOpen(true); else { setAgree(false); setCheckoutUrl(null); setChosen(p); } }}>{planCardLabel(p.trial_days)}</Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">{planCardTerms(p.trial_days, dollars(p.price_cents))}</p>
            </div>
          ))}
        </div>
      )}
      {verification.error ? <p role="alert" className="text-sm text-destructive">{verification.error.message}</p> : null}
      <AgencyVerificationDialog userId={userId} open={verifyOpen} onOpenChange={setVerifyOpen} />
      <Dialog open={!!chosen} onOpenChange={(o) => { if (!o && !busy) setChosen(null); }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{chosen?.label}</DialogTitle>
            <DialogDescription className="nums text-base font-semibold text-ink">{chosen ? `${dollars(chosen.price_cents)} per month` : ""}</DialogDescription>
          </DialogHeader>
          <ul className="space-y-1.5 text-sm text-foreground">
            {chosen && chosen.trial_days > 0 ? <li>{planTrialTerms(chosen.trial_days)}</li> : null}
            <li>Renews every month on the same date until you cancel</li>
            <li>Cancel any time – the plan stays active until the end of the month you paid for</li>
          </ul>
          <label htmlFor="plan-agree" className="flex items-start gap-2 text-sm text-ink">
            <Checkbox id="plan-agree" checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
            I agree to the billing terms
          </label>
          {PAYMENTS_TEST_MODE ? <p className="rounded-lg bg-muted px-3 py-2 text-center text-xs text-muted-foreground">{TEST_MODE_NOTICE}</p> : null}
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={busy} onClick={() => setChosen(null)}>Cancel</Button>
            <Button disabled={!agree} loading={busy} loadingText="Opening secure checkout…" onClick={() => void go()}>{planStartLabel(chosen?.trial_days ?? 0)}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PackSection({ userId }: { userId: string }) {
  const q = useQuery(employerPlanQuery(userId));
  const [busy, setBusy] = useState(false);
  const d = q.data;
  const [packKey, setPackKey] = useState<string | undefined>(undefined);
  const packs = packChoices(d?.offers.packs, d?.offers.pack);
  const offer = packs.find(p => p.key === packKey) ?? packs[0] ?? null;
  const prices = useQuery(publicPricesQuery());
  const pricing = usePricing();
  const standardCents = prices.data?.find(r => r.key === "post_standard")?.cents ?? 0;
  const math = offer && offer.quantity > 0 ? { cents: offer.price_cents, quantity: offer.quantity, perPostCents: Math.round(offer.price_cents / offer.quantity), savingsCents: standardCents ? packSavingsCents(standardCents, offer) : 0 } : null;
  const includes = packIncludes(prices.data, offer?.key, pricing.pack.includes);
  return (
    <section data-tour="billing-pack" className="space-y-3">
      <h2 className="text-lg font-semibold text-ink">Pack posts</h2>
      {q.isLoading ? <TableSkeleton rows={2} /> : !d ? null : (
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-lg font-semibold text-ink"><Package className="size-5 text-primary" aria-hidden />{offer?.label ?? pricing.pack.name ?? "Pack posts"}</p>
              {math ? (
                <>
                  <p className="nums mt-2 text-3xl font-bold text-ink">{dollars(math.cents)}</p>
                  <p className="nums mt-1 text-sm text-muted-foreground">That's {dollars(math.perPostCents)} per post</p>
                  {math.savingsCents > 0 ? <p className="nums mt-1 text-sm font-medium text-match-strong-foreground">Save {dollars(math.savingsCents)} compared with buying {math.quantity} {pricing.posts.standard.name} posts</p> : null}
                  <div className="mt-3"><PackSizePicker packs={packs} value={offer?.key} onChange={setPackKey} /></div>
                  <ul className="mt-4 space-y-2 text-sm text-foreground">
                    {includes.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{f}</li>)}
                  </ul>
                </>
              ) : null}
            </div>
            <div className="flex flex-col gap-2 md:items-end md:text-right">
              <p className="text-sm text-ink">Posts left: <span className="nums font-semibold">{d.pack_credits}</span></p>
              {offer ? <Button loading={busy} loadingText="Opening secure checkout…" onClick={async () => { setBusy(true); try { window.location.assign(await startPackCheckout("/employer/billing", undefined, offer.key)); } catch (e) { toast.error(errText(e)); setBusy(false); } }}>Buy {offer.label}</Button> : null}
            </div>
          </div>
          {d.pack_history.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                  <tr><th className="py-2 pr-3 font-semibold">Date</th><th className="py-2 pr-3 font-semibold">What</th><th className="nums py-2 pr-3 text-right font-semibold">Change</th><th className="nums py-2 text-right font-semibold">Balance after</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {d.pack_history.map((r) => (
                    <tr key={r.id}>
                      <td className="nums py-2.5 pr-3 text-muted-foreground">{shortDate(r.created_at)}</td>
                      <td className="py-2.5 pr-3 text-ink">{r.kind === "used" && r.job_id ? <>Used on <Link to="/employer/jobs" search={{ highlight: r.job_id }} className="text-primary underline">{r.job_title ?? "a job"}</Link></> : packHistoryText(r, `a ${r.delta}-post pack`)}</td>
                      <td className={cn("nums py-2.5 pr-3 text-right font-semibold", r.delta > 0 ? "text-match-strong-foreground" : "text-ink")}>{signed(r.delta)}</td>
                      <td className="nums py-2.5 text-right text-ink">{r.balance_after ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="mt-3 text-sm text-muted-foreground">Pack posts never expire. Use one when you post a job.</p>}
        </div>
      )}
    </section>
  );
}
