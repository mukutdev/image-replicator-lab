import { createFileRoute, Link } from "@tanstack/react-router";
import { teamQuery } from "@/lib/team";
import { PageContainer } from "@/components/app";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, ReceiptText } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { usePricing, fmtDate } from "@/config/plans";
import { friendlyError } from "@/lib/db/errors";
import { InterviewCreditCard, LowCreditBanner } from "@/components/employer/InterviewCreditCard";
import { PaymentReference } from "@/components/employer/PaymentReference";
import { PackSection, PlanProblemBanner, PlanSection, useBillingReturn } from "@/components/employer/PlanBilling";
import { publicPricesQuery } from "@/config/plans";
import { formatCents, promoBreakdown, listPayments, completedPayments, unfinishedPayments, PAYMENT_STATUS_CLASS, paymentProductLabel, paymentStatusLabel, type PaymentRow } from "@/lib/payments";

import { UpgradeJobsCard } from "@/components/employer/UpgradeFeaturedButton";

export const Route = createFileRoute("/employer/billing")({
  head: () => pageHead("Billing", "Your payments and interview credit."),
  validateSearch: (s: Record<string, unknown>): { credits?: string; session_id?: string; plan?: string; pack?: string; portal?: string } => ({
    ...(typeof s["credits"] === "string" ? { credits: s["credits"] } : {}),
    ...(typeof s["plan"] === "string" ? { plan: s["plan"] } : {}),
    ...(typeof s["pack"] === "string" ? { pack: s["pack"] } : {}),
    ...(typeof s["portal"] === "string" ? { portal: s["portal"] } : {}),
    ...(typeof s["session_id"] === "string" ? { session_id: s["session_id"] } : {}),
  }),
  component: BillingGate,
});

function StatusPill({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", PAYMENT_STATUS_CLASS[status] ?? "bg-muted text-muted-foreground")}>
      {paymentStatusLabel(status)}
    </span>
  );
}

/** Paid amount; with a promo: Price, Promo code, Paid. */
function Amount({ p }: { p: PaymentRow }) {
  const promo = promoBreakdown(p);
  if (!promo) return <>{formatCents(p.amount_cents)}</>;
  return (
    <dl className="inline-grid grid-cols-[auto_auto] gap-x-3 text-right text-xs font-normal">
      <dt className="text-muted-foreground">Price</dt><dd className="text-ink">{promo.list}</dd>
      <dt className="text-muted-foreground">Promo code {promo.code}</dt><dd className="text-match-strong-foreground">{promo.discount}</dd>
      <dt className="text-muted-foreground">Paid</dt><dd className="text-sm font-semibold text-ink">{promo.paid}</dd>
    </dl>
  );
}

/** B7: billing is for the account owner; team members see a short note instead. */
function BillingGate() {
  const { session } = Route.useRouteContext();
  const team = useQuery(teamQuery(session.userId));
  if (team.data?.my_role === "member") return <PageContainer size="default"><h1 className="text-2xl font-bold text-ink">Billing</h1><p className="mt-2 text-muted-foreground">Billing and plans are managed by your account owner. Ask them if you need more posts or credit.</p></PageContainer>;
  return <Billing />;
}

function Billing() {
  const { session } = Route.useRouteContext();
  const pricing = usePricing();
  const search = Route.useSearch();
  const q = useQuery({ queryKey: ["employer", "billing", session.userId], queryFn: listPayments });
  const allRows = q.data ?? [];
  const rows = completedPayments(allRows);
  const unfinished = unfinishedPayments(allRows);
  useBillingReturn(session.userId, search);
  const prices = useQuery(publicPricesQuery());
  const productLabel = (key: string) => ["standard", "featured", "credits"].includes(key) ? paymentProductLabel(key) : prices.data?.find((r) => r.key === key)?.label ?? paymentProductLabel(key);
  const creditSearch = { ...(search.credits ? { credits: search.credits } : {}), ...(search.credits && search.session_id ? { session_id: search.session_id } : {}) };

  const jobTitle = (p: PaymentRow) => p.product === "credits" ? "Added to interview credit" : !p.job_id && p.product !== "standard" && p.product !== "featured" ? productLabel(p.product) : (p.job as unknown as { title: string } | null)?.title ?? "—";
  const receiptButton = (p: PaymentRow) => p.status === "paid" && !p.stripe_session_id ? <span className="text-xs text-muted-foreground">Receipt emailed</span> : p.status === "paid" && p.stripe_session_id ? <Button data-tour="billing-receipts" asChild variant="outline" size="sm"><Link to="/employer/receipt/$invoiceId" params={{ invoiceId: p.stripe_session_id }}><ReceiptText className="size-4" />Receipt</Link></Button> : null;

  return (
    <PageContainer size="wide">
      <PageHeader title="Billing" description="Your plan, pack posts, payments and interview credit." />
      <PlanProblemBanner userId={session.userId} />
      <LowCreditBanner userId={session.userId} />
      {/* One column: Plan, Pack posts, Interview credit, then Payment history. */}
      <PlanSection userId={session.userId} />
      <PackSection userId={session.userId} />
      <UpgradeJobsCard userId={session.userId} />
      <InterviewCreditCard userId={session.userId} search={creditSearch} />
      <div className="flex flex-wrap items-end justify-between gap-2 pt-2">
        <h2 className="text-h3 font-semibold text-ink">Payment history</h2>
        {rows.length ? <p className="text-sm text-muted-foreground">Paid total <span className="nums font-semibold text-ink">{formatCents(rows.filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amount_cents, 0))}</span></p> : null}
      </div>
      {q.isLoading ? <TableSkeleton rows={3} /> : q.isError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {friendlyError(q.error)} <Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>Try again</Button>
        </div>
      ) : !rows.length ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
          <CreditCard className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-2 font-semibold text-ink">No payments yet</p>
          <p className="mt-1 text-sm text-muted-foreground">When you pay for a {pricing.posts.standard.name} or {pricing.posts.featured.name} post, it shows up here.</p>
          <Button asChild className="mt-4"><Link to="/employer/jobs/new">Post a job</Link></Button>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-border bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Details</th>
                  <th className="px-3 py-3 font-semibold">Product</th>
                  <th className="nums px-3 py-3 text-right font-semibold">Amount</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((p) => (
                  <tr key={`${p.created_at}-${p.job_id ?? p.product}`}>
                    <td className="nums px-5 py-3.5 text-muted-foreground">{fmtDate(new Date(p.created_at))}</td>
                    <td className="px-3 py-3.5 text-ink">{jobTitle(p)}<div className="mt-1 text-muted-foreground"><span className="mr-1 text-xs">Reference</span><PaymentReference id={p.stripe_session_id} /></div></td>
                    <td className="px-3 py-3.5 text-ink">{productLabel(p.product)}</td>
                    <td className="nums px-3 py-3.5 text-right font-semibold text-ink"><Amount p={p} /></td>
                    <td className="px-3 py-3.5"><StatusPill status={p.status} /></td>
                    <td className="px-3 py-3.5">{receiptButton(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3 md:hidden">
            {rows.map((p) => (
              <li key={`${p.created_at}-${p.job_id ?? p.product}`} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{jobTitle(p)}</p>
                    <p className="text-xs text-muted-foreground">{productLabel(p.product)} · {fmtDate(new Date(p.created_at))}</p>
                  </div>
                  <StatusPill status={p.status} />
                </div>
                <div className="nums mt-2 text-sm font-semibold text-ink"><Amount p={p} /></div>
                <div className="mt-1 text-muted-foreground"><span className="mr-1 text-xs">Reference</span><PaymentReference id={p.stripe_session_id} /></div>
                <div className="mt-3">{receiptButton(p)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
      {unfinished.length ? <details className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted-foreground"><summary className="font-medium text-ink">Checkouts not completed — nothing was charged ({unfinished.length})</summary><ul className="mt-3 space-y-2">{unfinished.map(p => <li key={`${p.created_at}-${p.job_id ?? p.product}`}>{jobTitle(p)} · {paymentStatusLabel(p.status)}</li>)}</ul></details> : null}
    </PageContainer>
  );
}
