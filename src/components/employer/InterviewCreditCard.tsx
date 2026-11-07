import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { fmtDate } from "@/config/plans";
import { confirmPayment, formatCents } from "@/lib/payments";
import { creditExplainer, creditsQuery, creditUsedFor, creditWhat, customCreditError, interviewEstimate, signedCents, startCreditCheckout, startCustomCreditCheckout } from "@/lib/credits";
import { cn } from "@/lib/utils";

export function InterviewCreditCard({ userId, search }: { userId: string; search: { credits?: string; session_id?: string } }) {
  const q = useQuery(creditsQuery(userId));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [pending, setPending] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customDollars, setCustomDollars] = useState("");
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current || !search.credits) return;
    handled.current = true;
    const clear = () => void navigate({ to: "/employer/billing", search: {}, replace: true });
    if (search.credits === "canceled") { toast.info("No payment was made."); clear(); return; }
    if (search.credits === "success" && search.session_id) {
      confirmPayment(search.session_id, { maxAttempts: 10 })
        .then(() => { toast.success("Credit added"); })
        .catch((e) => toast.error(e instanceof Error ? e.message : "We couldn't confirm your payment. Please try again."))
        .finally(() => { void qc.invalidateQueries({ queryKey: ["employer", "credits", userId] }); void qc.invalidateQueries({ queryKey: ["employer", "billing", userId] }); clear(); });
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

  if (q.isLoading) return <TableSkeleton rows={2} />;
  if (q.isError || !q.data) return <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{q.error instanceof Error ? q.error.message : "Interview credit couldn't be loaded."} <Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>Try again</Button></div>;
  const c = q.data;
  return (
    <section aria-labelledby="credit-title" className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <div className="flex items-start gap-3">
        <Wallet className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <h2 id="credit-title" className="font-semibold text-ink">Interview credit</h2>
          <p className="nums text-3xl font-bold text-ink">{formatCents(c.balance_cents)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{creditExplainer(c)}</p>
        </div>
      </div>
      {c.packs.length ? (() => {
        const customErr = customCreditError(customDollars, c);
        const customCents = Number(customDollars) * 100;
        const estimate = !customErr && customDollars.trim() !== "" ? interviewEstimate(customCents, c) : null;
        return (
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
        );
      })() : null}
      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink">Credit history</h3>
        {!c.history.length ? <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">No credit activity yet.</p> : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="py-2 pr-3 font-semibold">Date</th><th className="px-3 py-2 font-semibold">What</th><th className="px-3 py-2 text-right font-semibold">Amount</th><th className="py-2 pl-3 font-semibold">Used for</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {c.history.map(e => {
                    const used = creditUsedFor(e);
                    return <tr key={e.id}>
                      <td className="nums whitespace-nowrap py-2.5 pr-3 text-muted-foreground">{fmtDate(new Date(e.created_at))}</td>
                      <td className="px-3 py-2.5 text-ink">{creditWhat(e)}</td>
                      <td className={cn("nums whitespace-nowrap px-3 py-2.5 text-right font-semibold", e.amount_cents < 0 ? "text-destructive" : "text-match-strong-foreground")}>{signedCents(e.amount_cents)}</td>
                      <td className="py-2.5 pl-3">
                        {used.jobId ? <Link to="/employer/prescreening/$jobId" params={{ jobId: used.jobId }} className="text-primary hover:underline">{used.label}</Link> : used.label}
                        {used.sessionId ? <> <Link to="/employer/receipt/$invoiceId" params={{ invoiceId: used.sessionId }} className="text-xs text-primary hover:underline">Receipt</Link></> : null}
                      </td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
            <ul className="space-y-3 sm:hidden">
              {c.history.map(e => {
                const used = creditUsedFor(e);
                return <li key={e.id} className="rounded-lg border border-border p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-ink">{creditWhat(e)}</p>
                    <p className={cn("nums whitespace-nowrap font-semibold", e.amount_cents < 0 ? "text-destructive" : "text-match-strong-foreground")}>{signedCents(e.amount_cents)}</p>
                  </div>
                  <p className="nums mt-1 text-xs text-muted-foreground">{fmtDate(new Date(e.created_at))}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Used for: {used.jobId ? <Link to="/employer/prescreening/$jobId" params={{ jobId: used.jobId }} className="text-primary hover:underline">{used.label}</Link> : used.label}
                    {used.sessionId ? <> · <Link to="/employer/receipt/$invoiceId" params={{ invoiceId: used.sessionId }} className="text-primary hover:underline">Receipt</Link></> : null}
                  </p>
                </li>;
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
