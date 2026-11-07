import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, ReceiptText } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { fmtDate } from "@/config/plans";
import { friendlyError } from "@/lib/db/errors";
import { InterviewCreditCard, LowCreditBanner } from "@/components/employer/InterviewCreditCard";
import { formatCents, listPayments, PAYMENT_STATUS_CLASS, paymentProductLabel, paymentStatusLabel, type PaymentRow } from "@/lib/payments";

export const Route = createFileRoute("/employer/billing")({
  head: () => pageHead("Billing", "Your payments and interview credit."),
  validateSearch: (s: Record<string, unknown>): { credits?: string; session_id?: string } => ({
    ...(typeof s["credits"] === "string" ? { credits: s["credits"] } : {}),
    ...(typeof s["session_id"] === "string" ? { session_id: s["session_id"] } : {}),
  }),
  component: Billing,
});

function StatusPill({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", PAYMENT_STATUS_CLASS[status] ?? "bg-muted text-muted-foreground")}>
      {paymentStatusLabel(status)}
    </span>
  );
}

function Billing() {
  const { session } = Route.useRouteContext();
  const search = Route.useSearch();
  const q = useQuery({ queryKey: ["employer", "billing", session.userId], queryFn: listPayments });
  const rows = q.data ?? [];

  const jobTitle = (p: PaymentRow) => p.product === "credits" ? "Added to interview credit" : (p.job as unknown as { title: string } | null)?.title ?? "—";
  const receiptButton = (p: PaymentRow) => p.status === "paid" && p.stripe_session_id ? <Button asChild variant="outline" size="sm"><Link to="/employer/receipt/$invoiceId" params={{ invoiceId: p.stripe_session_id }}><ReceiptText className="size-4" />Receipt</Link></Button> : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Billing" description="Your payments and interview credit." />
      <LowCreditBanner userId={session.userId} />
      <InterviewCreditCard userId={session.userId} search={search} />
      {q.isLoading ? <TableSkeleton rows={3} /> : q.isError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {friendlyError(q.error)} <Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>Try again</Button>
        </div>
      ) : !rows.length ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
          <CreditCard className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-2 font-semibold text-ink">No payments yet</p>
          <p className="mt-1 text-sm text-muted-foreground">When you pay for a Standard or Featured post, it shows up here.</p>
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
                    <td className="px-3 py-3.5 text-ink">{jobTitle(p)}</td>
                    <td className="px-3 py-3.5 text-ink">{paymentProductLabel(p.product)}</td>
                    <td className="nums px-3 py-3.5 text-right font-semibold text-ink">{formatCents(p.amount_cents)}</td>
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
                    <p className="text-xs text-muted-foreground">{paymentProductLabel(p.product)} · {fmtDate(new Date(p.created_at))}</p>
                  </div>
                  <StatusPill status={p.status} />
                </div>
                <p className="nums mt-2 text-sm font-semibold text-ink">{formatCents(p.amount_cents)}</p>
                <div className="mt-3">{receiptButton(p)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
