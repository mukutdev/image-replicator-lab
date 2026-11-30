import { PRICING, usePricing } from "@/config/plans";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Mic, Video, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { fmtDate } from "@/config/plans";
import { confirmPayment, isPaymentPending, PAYMENT_PROCESSING, formatCents } from "@/lib/payments";
import { creditExplainer, creditHistoryCsv, creditLow, creditsQuery, creditUsedFor, creditWhatFull, customCreditError, interviewEstimate, setCreditAlert, signedCents, spendingByJob, startCreditCheckout, startCustomCreditCheckout, type Credits } from "@/lib/credits";
import { cn } from "@/lib/utils";

type CreditTab = "overview" | "spending" | "history";
const TABS: { key: CreditTab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "spending", label: "Spending" },
  { key: "history", label: "History" },
];
const HISTORY_PAGE = 20;

/** Amber low-balance banner; render on Billing and the employer dashboard. */
export function LowCreditBanner({ userId }: { userId: string }) {
  const q = useQuery(creditsQuery(userId));
  if (!q.data || !creditLow(q.data)) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 p-4">
      <p className="text-sm text-ink">Interview credit is low: <span className="nums font-semibold">{formatCents(q.data.balance_cents)}</span> left. Add credit so candidates can keep taking interviews.</p>
      <Button asChild size="sm"><Link to="/employer/billing">Add credit</Link></Button>
    </div>
  );
}

function CreditAlertSetting({ c, userId }: { c: Credits; userId: string }) {
  const qc = useQueryClient();
  const [on, setOn] = useState(c.low_alert_cents > 0);
  const [dollars, setDollars] = useState(String(Math.round(c.low_alert_cents / 100)));
  const [saving, setSaving] = useState(false);
  useEffect(() => { setOn(c.low_alert_cents > 0); setDollars(String(Math.round(c.low_alert_cents / 100))); }, [c.low_alert_cents]);

  const save = async (nextOn: boolean, nextDollars: string) => {
    const n = Number(nextDollars);
    if (nextOn && (!Number.isInteger(n) || n <= 0)) { toast.error("Enter a whole dollar amount."); return; }
    setSaving(true);
    try {
      await setCreditAlert(nextOn ? n * 100 : 0);
      toast.success(nextOn ? "Low-credit alert saved" : "Low-credit alert turned off");
      void qc.invalidateQueries({ queryKey: ["employer", "credits", userId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The alert couldn't be saved. Please try again.");
    } finally { setSaving(false); }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-ink">
      <Switch checked={on} disabled={saving} aria-label="Email me when credit is low" onCheckedChange={(v) => { setOn(v); void save(v, dollars); }} />
      <span>Email me when credit drops below</span>
      <span className="relative">
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden>$</span>
        <input
          type="number" inputMode="numeric" min={1} step={1} value={dollars} disabled={!on || saving}
          onChange={e => setDollars(e.target.value)}
          onBlur={() => { if (on) void save(true, dollars); }}
          aria-label="Low credit alert amount in dollars"
          className="min-h-11 w-20 rounded-md border border-border bg-background pl-6 pr-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
        />
      </span>
      {!on ? <span className="text-muted-foreground">Off</span> : null}
    </div>
  );
}

function UsedForCell({ e }: { e: Credits["history"][number] }) {
  const used = creditUsedFor(e);
  return (
    <>
      {used.jobId ? <Link to="/employer/prescreening/$jobId" params={{ jobId: used.jobId }} className="text-primary hover:underline">{used.label}</Link> : used.label}
      {used.sessionId ? <> · <Link to="/employer/receipt/$invoiceId" params={{ invoiceId: used.sessionId }} className="text-primary hover:underline">Receipt</Link></> : null}
    </>
  );
}

export function InterviewCreditCard({ userId, search }: { userId: string; search: { credits?: string; session_id?: string } }) {
  usePricing();
  const q = useQuery(creditsQuery(userId));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [pending, setPending] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customDollars, setCustomDollars] = useState("");
  const [tab, setTab] = useState<CreditTab>("overview");
  const [shown, setShown] = useState(HISTORY_PAGE);
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current || !search.credits) return;
    handled.current = true;
    const clear = () => void navigate({ to: "/employer/billing", search: {}, replace: true });
    if (search.credits === "canceled") { toast.info("No payment was made."); clear(); return; }
    if (search.credits === "success" && search.session_id) {
      (toast.loading(PAYMENT_PROCESSING, { id: "payment-processing" }), confirmPayment(search.session_id))
        .then(() => { toast.success("Credit added"); })
        .catch((e) => isPaymentPending(e) ? toast.info(e.message, { duration: 15000 }) : toast.error(e instanceof Error ? e.message : "We couldn't confirm your payment. Please try again."))
        .finally(() => { toast.dismiss("payment-processing"); void qc.invalidateQueries({ queryKey: ["employer", "credits", userId] }); void qc.invalidateQueries({ queryKey: ["employer", "billing", userId] }); clear(); });
    } else clear();
  }, [search.credits, search.session_id, navigate, qc, userId]);

  const buy = async (key: string) => {
    setPending(key);
    try { window.location.href = await startCreditCheckout(key, window.location.origin); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Payment couldn't be started. Please try again."); setPending(null); }
  };

  const buyCustom = async (cents: number) => {
    setPending("custom");
    try { window.location.href = await startCustomCreditCheckout(cents, window.location.origin); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Payment couldn't be started. Please try again."); setPending(null); }
  };

  const downloadCsv = (c: Credits) => {
    const blob = new Blob([creditHistoryCsv(c.history)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "interview-credit-history.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (q.isLoading) return <TableSkeleton rows={2} />;
  if (q.isError || !q.data) return <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{q.error instanceof Error ? q.error.message : "Interview credit couldn't be loaded."} <Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>Try again</Button></div>;
  const c = q.data;
  const customErr = customCreditError(customDollars, c);
  const customCents = Number(customDollars) * 100;
  const estimate = !customErr && customDollars.trim() !== "" ? interviewEstimate(customCents, c) : null;
  const jobs = spendingByJob(c);
  const history = c.history.slice(0, shown);

  return (
    <section data-tour="billing-credit" aria-labelledby="credit-title" className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <div className="flex items-start gap-3">
        <Wallet className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <h2 id="credit-title" className="font-semibold text-ink">Interview credit</h2>
          <p className="nums text-3xl font-bold text-ink">{formatCents(c.balance_cents)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{creditExplainer(c)}</p>
        </div>
      </div>

      <div role="tablist" aria-label="Interview credit sections" className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {TABS.map(t => (
          <button
            key={t.key} role="tab" aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn("min-h-11 shrink-0 rounded-md px-3 text-sm font-medium", tab === t.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
          >{t.label}</button>
        ))}
      </div>

      {tab === "overview" ? (
        <div className="space-y-4">
          {c.packs.length ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                {c.packs.map(p => <Button key={p.key} variant="outline" className="min-h-11" loading={pending === p.key} loadingText="Opening…" disabled={!!pending} onClick={() => void buy(p.key)}>Add {formatCents(p.cents).replace(/\.00$/, "")}</Button>)}
                <Button variant="outline" className="min-h-11" disabled={!!pending} aria-expanded={customOpen} onClick={() => setCustomOpen(o => !o)}>Other amount</Button>
              </div>
              {customOpen ? (
                <div className="space-y-1.5">
                  <div className="flex gap-2">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden>$</span>
                      <input
                        type="number" inputMode="numeric" min={1} step={1} value={customDollars}
                        onChange={e => setCustomDollars(e.target.value)}
                        aria-label="Custom credit amount in dollars" aria-invalid={!!customErr}
                        className="min-h-11 w-32 rounded-md border border-border bg-background pl-7 pr-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                    <Button className="min-h-11" loading={pending === "custom"} loadingText="Opening…" disabled={!!pending || !!customErr || customDollars.trim() === ""} onClick={() => void buyCustom(customCents)}>Add credit</Button>
                  </div>
                  {customErr ? <p role="alert" className="text-xs text-destructive">{customErr}</p> : null}
                  {estimate ? <p className="text-xs text-muted-foreground">{estimate}</p> : null}
                </div>
              ) : null}
            </div>
          ) : null}
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {([
              ["Spent last 30 days", formatCents(c.spending.spent_30d_cents)],
              ["Interviews paid from credit", String(c.spending.interviews_paid)],
              ["Total added", formatCents(c.spending.added_total_cents)],
            ] as const).map(([label, value]) => (
              <div key={label} className="rounded-lg border border-border bg-background p-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="nums mt-0.5 text-lg font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <CreditAlertSetting c={c} userId={userId} />
        </div>
      ) : null}

      {tab === "spending" ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">Where your credit went</h3>
          {!jobs.length ? <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">No credit used yet. {PRICING.posts.standard.name} includes {PRICING.posts.standard.interviews} interviews; {PRICING.posts.featured.name} includes {PRICING.posts.featured.interviews}.</p> : (
            <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="py-2 pr-3 font-semibold">Job</th><th className="px-3 py-2 font-semibold">Interviews</th><th className="px-3 py-2 text-right font-semibold">Spent</th><th className="py-2 pl-3 font-semibold">Last used</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {jobs.map(j => (
                      <tr key={j.job_id}>
                        <td className="py-2.5 pr-3"><Link to="/employer/prescreening/$jobId" params={{ jobId: j.job_id }} className="text-primary hover:underline">{j.job_title || "View job"}</Link></td>
                        <td className="nums px-3 py-2.5 text-ink">{j.voice} voice · {j.video} video</td>
                        <td className="nums whitespace-nowrap px-3 py-2.5 text-right font-semibold text-ink">{formatCents(j.spent_cents)}</td>
                        <td className="nums whitespace-nowrap py-2.5 pl-3 text-muted-foreground">{j.last_at ? fmtDate(new Date(j.last_at)) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="space-y-3 sm:hidden">
                {jobs.map(j => (
                  <li key={j.job_id} className="rounded-lg border border-border p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <Link to="/employer/prescreening/$jobId" params={{ jobId: j.job_id }} className="font-medium text-primary hover:underline">{j.job_title || "View job"}</Link>
                      <p className="nums whitespace-nowrap font-semibold text-ink">{formatCents(j.spent_cents)}</p>
                    </div>
                    <p className="nums mt-1 text-xs text-muted-foreground">{j.voice} voice · {j.video} video{j.last_at ? ` · Last used ${fmtDate(new Date(j.last_at))}` : ""}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}

      {tab === "history" ? (
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Credit history</h3>
            {c.history.length ? <Button variant="outline" size="sm" onClick={() => downloadCsv(c)}><Download className="size-4" />Download CSV</Button> : null}
          </div>
          {!c.history.length ? <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">No credit activity yet.</p> : (
            <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="py-2 pr-3 font-semibold">Date</th><th className="px-3 py-2 font-semibold">What</th><th className="px-3 py-2 font-semibold">Used for</th><th className="px-3 py-2 text-right font-semibold">Amount</th><th className="py-2 pl-3 text-right font-semibold">Balance after</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {history.map(e => (
                      <tr key={e.id}>
                        <td className="nums whitespace-nowrap py-2.5 pr-3 text-muted-foreground">{fmtDate(new Date(e.created_at))}</td>
                        <td className="px-3 py-2.5 text-ink">
                          <span className="inline-flex items-center gap-1.5">
                            {e.kind === "usage" && e.media === "voice" ? <Mic className="size-3.5 text-muted-foreground" aria-hidden /> : null}
                            {e.kind === "usage" && e.media === "video" ? <Video className="size-3.5 text-muted-foreground" aria-hidden /> : null}
                            {creditWhatFull(e)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5"><UsedForCell e={e} /></td>
                        <td className={cn("nums whitespace-nowrap px-3 py-2.5 text-right font-semibold", e.amount_cents < 0 ? "text-destructive" : "text-match-strong-foreground")}>{signedCents(e.amount_cents)}</td>
                        <td className="nums whitespace-nowrap py-2.5 pl-3 text-right text-muted-foreground">{e.balance_after_cents === null ? "—" : formatCents(e.balance_after_cents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="space-y-3 sm:hidden">
                {history.map(e => (
                  <li key={e.id} className="rounded-lg border border-border p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-ink">
                        <span className="inline-flex items-center gap-1.5">
                          {e.kind === "usage" && e.media === "voice" ? <Mic className="size-3.5 text-muted-foreground" aria-hidden /> : null}
                          {e.kind === "usage" && e.media === "video" ? <Video className="size-3.5 text-muted-foreground" aria-hidden /> : null}
                          {creditWhatFull(e)}
                        </span>
                      </p>
                      <p className={cn("nums whitespace-nowrap font-semibold", e.amount_cents < 0 ? "text-destructive" : "text-match-strong-foreground")}>{signedCents(e.amount_cents)}</p>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Used for: <UsedForCell e={e} /></p>
                    <p className="nums mt-1 text-xs text-muted-foreground">{fmtDate(new Date(e.created_at))}{e.balance_after_cents !== null ? ` · Balance after ${formatCents(e.balance_after_cents)}` : ""}</p>
                  </li>
                ))}
              </ul>
              {c.history.length > shown ? <div className="mt-3 text-center"><Button variant="outline" size="sm" onClick={() => setShown(s => s + HISTORY_PAGE)}>Show more</Button></div> : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
