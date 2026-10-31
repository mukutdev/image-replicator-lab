import { Check, Circle, Download, LockKeyhole } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { formatCents, receiptPlan, type PaymentReceipt as Receipt } from "@/lib/payments";

export function PaymentReceipt({ receipt }: { receipt: Receipt }) {
  const reduced = useReducedMotion();
  return <article id="payment-receipt" className="mx-auto w-full max-w-xl rounded-lg border border-border bg-surface p-5 shadow-card-hover sm:p-8">
    <header className="text-center">
      <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-match-strong text-match-strong-foreground">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
          <motion.path d="m5 12 4 4L19 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={reduced ? { opacity: 0 } : { pathLength: 0 }} animate={reduced ? { opacity: 1 } : { pathLength: 1 }} transition={{ duration: 0.25, ease: "easeOut" }} />
        </svg>
      </div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">JobsAnytime · Receipt</p>
      <h1 className="text-2xl font-bold text-ink">Payment successful</h1>
      <p className="mt-2 text-sm text-muted-foreground">Thank you! Your job post is paid.</p>
    </header>
    <dl className="my-6 divide-y divide-border border-y border-border text-sm">
      {[["Job", receipt.job_title], ["Plan", receiptPlan(receipt.product)], ["Date", new Date(receipt.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })], ["Reference", receipt.reference], ["Total paid", `${formatCents(receipt.amount_cents)} ${receipt.currency.toUpperCase()}`]].map(([label, value]) =>
        <div key={label} className="grid grid-cols-[90px_1fr] gap-4 py-3"><dt className="text-muted-foreground">{label}</dt><dd className={`min-w-0 break-words text-right text-ink ${label === "Total paid" ? "text-lg font-bold nums" : "font-medium"}`}>{value}</dd></div>)}
    </dl>
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">What happens next</h2>
      <ol className="space-y-3 text-sm">
        <li className="flex gap-3"><Check className="size-4 shrink-0 text-emerald" />Payment received</li>
        <li className="flex gap-3"><Circle className="size-4 shrink-0 fill-primary text-primary" /><span>Our team reviews your post <span className="text-muted-foreground">(usually same day)</span></span></li>
        <li className="flex gap-3 text-muted-foreground"><Circle className="size-4 shrink-0" />Your job goes live and we email you.</li>
      </ol>
    </section>
    <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-4 shrink-0" /><span className="break-words">Secure payment processed by Stripe. A receipt was sent to {receipt.email}.</span></p>
    {receipt.test_mode ? <p className="mt-3 text-xs text-muted-foreground">Test payment: no real money was charged.</p> : null}
    <div className="receipt-actions mt-6 grid gap-2 sm:grid-cols-2">
      <Button asChild><Link to="/employer/jobs">View my jobs</Link></Button>
      <Button variant="outline" asChild><Link to="/employer/jobs/new">Post another job</Link></Button>
      <Button variant="ghost" className="sm:col-span-2" onClick={() => window.print()}><Download className="size-4" />Download receipt</Button>
    </div>
  </article>;
}