import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, CreditCard, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { money } from "@/config/plans";
import { pageHead } from "@/lib/seo";
import { currentEmployer, invoices } from "@/mocks";

export const Route = createFileRoute("/employer/receipt/$invoiceId")({
  loader: ({ params }) => {
    const inv = invoices.find((i) => i.id === params.invoiceId);
    if (!inv) throw notFound();
    return { inv };
  },
  head: ({ loaderData }) => loaderData ? pageHead(`Receipt ${loaderData.inv.id}`, `Receipt for ${loaderData.inv.plan}, ${loaderData.inv.period}.`) : { meta: [{ title: "Receipt not found — JobsAnytime" }, { name: "robots", content: "noindex" }] },
  notFoundComponent: () => <div className="p-8 text-center"><p className="font-semibold text-ink">Receipt not found</p><Link to="/employer/billing" className="text-primary">Back to billing</Link></div>,
  component: Receipt,
});

function Receipt() {
  const { inv } = Route.useLoaderData();
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link to="/employer/billing" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />Back to billing</Link>
      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Receipt</p>
            <h1 className="text-xl font-bold text-ink">{inv.id}</h1>
            <p className="text-sm text-muted-foreground">{currentEmployer.company_name} · {inv.date}</p>
          </div>
          <span className="rounded-full bg-match-strong px-2.5 py-0.5 text-xs font-semibold text-match-strong-foreground">{inv.status}</span>
        </div>
        <dl className="nums mt-6 space-y-3 border-t border-border pt-4 text-sm">
          <Row k="Plan" v={inv.plan} />
          <Row k="Billing period" v={inv.period} />
          <Row k="Price" v={money(inv.regular)} />
          {inv.saving ? <Row k="Bundle saving" v={`−${money(inv.saving)}`} /> : null}
          <div className="border-t border-border pt-3"><Row k="Total paid" v={money(inv.amount)} bold /></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Payment method</dt><dd className="flex items-center gap-1.5 text-ink"><CreditCard className="size-4" />Card ending {inv.card}</dd></div>
        </dl>
        <Button className="mt-6 w-full sm:w-auto" onClick={() => toast("PDF download comes later")}><Download className="size-4" />Download PDF</Button>
      </section>
    </div>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className={bold ? "text-right font-bold text-ink" : "text-right text-ink"}>{v}</dd></div>;
}
