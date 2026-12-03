import { Check, Circle, Printer, LockKeyhole, Wallet } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { formatCents, promoBreakdown, receiptItem, receiptKind, type PaymentReceipt as Receipt } from "@/lib/payments";
import { creditsQuery } from "@/lib/credits";
import { JobStatusTracker } from "@/components/employer/JobStatusTracker";
import { PaymentReference } from "@/components/employer/PaymentReference";
import { usePricing } from "@/config/plans";

export function PaymentReceipt({ receipt, userId, fullId }: { receipt: Receipt; userId: string; fullId?: string | undefined }) {
  usePricing();
  const reduced = useReducedMotion();
  const kind = receiptKind(receipt);
  const isCredit = kind === "credits";
  const isOther = kind === "pack" || kind === "plan";
  const credits = useQuery({ ...creditsQuery(userId), enabled: isCredit });
  const rows: [string, string][] = isCredit || isOther
    ? [["Item", receiptItem(receipt)]]
    : [["Job", receipt.job_title ?? "—"], ["Plan", receiptItem(receipt)]];
  if (kind === "plan" && receipt.renews_at) rows.push(["Next payment", new Date(receipt.renews_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })]);
  rows.push(["Date", new Date(receipt.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })], ["Reference", receipt.reference]);
  const promo = promoBreakdown(receipt);
  // A 100%-off code is still a paid receipt ($0.00), never an error.
  if (promo) rows.push(["Price", promo.list], ["Promo code", `${promo.code} ${promo.discount}`.trim()]);
  rows.push([promo ? "Paid" : "Total paid", `${formatCents(receipt.amount_cents)} ${receipt.currency.toUpperCase()}`]);
  return <article id="payment-receipt" className="mx-auto w-full max-w-xl rounded-lg border border-border bg-surface p-5 shadow-card-hover sm:p-8">
    <header className="text-center">
      <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-match-strong text-match-strong-foreground">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
          <motion.path d="m5 12 4 4L19 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={reduced ? { opacity: 0 } : { pathLength: 0 }} animate={reduced ? { opacity: 1 } : { pathLength: 1 }} transition={{ duration: 0.25, ease: "easeOut" }} />
        </svg>
      </div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">JobsAnytime · Receipt</p>
      <h1 className="text-2xl font-bold text-ink">Payment successful</h1>
      <p className="mt-2 text-sm text-muted-foreground">{isCredit ? "Thank you! Your interview credit was added." : kind === "pack" ? "Thank you! Your pack posts were added." : kind === "plan" ? "Thank you! Your monthly plan is active." : "Thank you! Your job post is paid."}</p>
    </header>
    <dl className="my-6 divide-y divide-border border-y border-border text-sm">
      {rows.map(([label, value]) =>
        <div key={label} className="grid grid-cols-[90px_1fr] gap-4 py-3"><dt className="text-muted-foreground">{label}</dt><dd className={`min-w-0 break-words text-right text-ink ${label === "Total paid" || label === "Paid" ? "text-lg font-bold nums" : "font-medium"}`}>{label === "Reference" ? <PaymentReference id={fullId ?? receipt.reference} /> : value}</dd></div>)}
    </dl>
    {isOther ? null : isCredit ? (
      <section className="flex items-start gap-3 rounded-lg border border-border bg-background p-4">
        <Wallet className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="text-sm">
          <p className="text-ink">Your credit is ready to use. It covers voice and video interviews after the AI interview credits included with your post.</p>
          {credits.data ? <p className="nums mt-1 font-semibold text-ink">Balance: {formatCents(credits.data.balance_cents)}</p> : null}
        </div>
      </section>
    ) : (
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">What happens next</h2>
        <JobStatusTracker job={{ status: receipt.job?.status ?? "pending_approval", post_type: (receipt.product === "bomb" ? "featured" : receipt.product) as "standard" | "featured", paid_at: receipt.date, expires_at: receipt.job?.expires_at ?? null, slug: receipt.job?.slug }} />
      </section>
    )}
    <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-4 shrink-0" /><span className="break-words">Secure payment processed by Stripe.{receipt.email ? ` A receipt was sent to ${receipt.email}.` : ""}</span></p>
    {receipt.test_mode ? <p className="mt-3 text-xs text-muted-foreground">Test payment: no real money was charged.</p> : null}
    <div className="receipt-actions mt-6 grid gap-2 sm:grid-cols-2">
      {isOther ? (
        <>
          <Button asChild><Link to="/employer/billing" hash="plans">Back to billing</Link></Button>
          <Button variant="outline" asChild><Link to="/employer/jobs/new">Post a job</Link></Button>
        </>
      ) : isCredit ? (
        <>
          <Button asChild><Link to="/employer/billing">Back to billing</Link></Button>
          <Button variant="outline" asChild><Link to="/employer/jobs">Set up interviews</Link></Button>
        </>
      ) : (
        <>
          <Button asChild><Link to="/employer/jobs" search={receipt.job_id ? { highlight: receipt.job_id } : {}}>View my jobs</Link></Button>
          <Button variant="outline" asChild><Link to="/employer/jobs/new">Post another job</Link></Button>
        </>
      )}
      <Button variant="ghost" className="sm:col-span-2" onClick={() => window.print()}><Printer className="size-4" />Print receipt</Button>
    </div>
  </article>;
}