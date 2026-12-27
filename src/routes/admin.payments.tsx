import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { FilterSelect, SearchBox, fmtDate } from "@/components/admin/AdminKit";
import { ListState, useAdminId } from "@/components/admin/LiveAdmin";
import { fetchAdminPayments, fetchAllPayments, PAGE, paymentsCsv, stripeUrl, type AdminPayment, type PaymentFilters } from "@/lib/admin-payments";
import { formatCents, paymentStatusLabel, PAYMENT_STATUS_CLASS } from "@/lib/payments";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/payments")({
  head: () => pageHead("Admin · Payments", "Every payment with promo discounts and Stripe links. Read-only."),
  component: Page,
});

const STATUS: [string, string][] = [["paid", "Paid"], ["pending", "Pending"], ["failed", "Failed"], ["expired", "Expired"], ["refunded", "Refunded"]];
const KINDS: [string, string][] = [["post", "Job posts"], ["pack", "Packs"], ["plan", "Monthly plans"], ["credits", "Interview credit"]];
const PERIODS: [string, string][] = [["30", "30 days"], ["90", "90 days"], ["365", "1 year"], ["3650", "All time"]];

function Status({ s }: { s: string }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", PAYMENT_STATUS_CLASS[s] ?? "bg-muted text-muted-foreground")}>{s === "refunded" ? "Refunded" : paymentStatusLabel(s)}</span>;
}
function Company({ r }: { r: AdminPayment }) {
  return <span className="inline-flex flex-wrap items-center gap-1.5">
    {r.company_name ? <Link to="/admin/employers" search={r.payer_email ? { q: r.payer_email } : {}} className="font-medium text-primary hover:underline">{r.company_name}</Link> : <span className="text-muted-foreground">—</span>}
    {r.company_demo ? <Badge variant="secondary">Sample</Badge> : null}
  </span>;
}
function Item({ r }: { r: AdminPayment }) {
  return <div className="min-w-0">
    <p className="flex flex-wrap items-center gap-1.5 text-ink">{r.product_label ?? r.product}{r.is_renewal ? <Badge variant="info">Renewal</Badge> : null}</p>
    {r.job_title ? (r.job_slug ? <Link to="/jobs/$slug" params={{ slug: r.job_slug }} className="text-xs text-primary hover:underline">{r.job_title}</Link> : <p className="text-xs text-muted-foreground">{r.job_title}</p>) : null}
  </div>;
}
const Promo = ({ r }: { r: AdminPayment }) => r.discount_cents > 0 ? <span className="whitespace-nowrap text-xs"><span className="font-medium text-ink">{r.promo_code}</span> <span className="text-match-strong-foreground">−{formatCents(r.discount_cents)}</span></span> : null;
function StripeLink({ r }: { r: AdminPayment }) {
  const url = stripeUrl(r);
  return url ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">Stripe<ExternalLink className="size-3" aria-hidden /></a> : <span className="text-xs text-muted-foreground">—</span>;
}
const when = (r: AdminPayment) => fmtDate(r.paid_at ?? r.created_at);

function Page() {
  const id = useAdminId();
  // Aron #51: open on All so unpaid and failed checkouts are visible too.
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [days, setDays] = useState("90");
  const [promoOnly, setPromoOnly] = useState(false);
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  useEffect(() => { const t = setTimeout(() => { setSearch(typed); setPage(1); }, 300); return () => clearTimeout(t); }, [typed]);
  const filters: PaymentFilters = { status: status || null, kind: kind || null, search, days: Number(days), promoOnly };
  const q = useQuery({ queryKey: ["admin", "payments", id, filters, page], enabled: !!id, placeholderData: keepPreviousData, queryFn: () => fetchAdminPayments(filters, PAGE, (page - 1) * PAGE) });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const s = q.data?.summary;
  const rows = q.data?.rows ?? [];
  const pages = Math.max(1, Math.ceil((q.data?.total_count ?? 0) / PAGE));

  const download = async () => {
    setExporting(true);
    try {
      const all = await fetchAllPayments(filters);
      const url = URL.createObjectURL(new Blob([paymentsCsv(all)], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url; a.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't download the CSV."); }
    finally { setExporting(false); }
  };

  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader title="Payments" description="Every payment, promo discounts and Stripe references. Read-only."
        action={<Button variant="outline" onClick={() => void download()} loading={exporting} loadingText="Preparing CSV…" disabled={!q.data?.total_count}><Download className="size-4" />Download CSV</Button>} />
      {s ? <div data-tour="admin-pay-summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[["Paid", formatCents(s.paid_cents)], ["Payments", String(s.paid_count)], ["Promo discounts", s.discount_cents > 0 ? `−${formatCents(s.discount_cents)}` : formatCents(0)]].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border bg-surface p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-ink tabular-nums">{value}</p>
            {label === "Promo discounts" ? <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{s.promo_count} {s.promo_count === 1 ? "code" : "codes"} used{s.test_mode_count > 0 ? <Badge variant="secondary">Test mode</Badge> : null}</p> : null}
          </div>
        ))}
      </div> : null}
      <div data-tour="admin-pay-filters" className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
        <SearchBox value={typed} onChange={setTyped} placeholder="Search company, payer, email, promo code, Stripe reference or job" />
        <FilterSelect label="Status" value={status} onChange={reset(setStatus)} options={STATUS} />
        <FilterSelect label="Type" value={kind} onChange={reset(setKind)} options={KINDS} />
        <FilterSelect label="Period" value={days} onChange={reset((v: string) => setDays(v || "3650"))} options={PERIODS} />
        <label className="flex min-h-10 items-center gap-2 text-sm text-ink"><Switch checked={promoOnly} onCheckedChange={reset(setPromoOnly)} />Promo codes only</label>
      </div>
      <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
      {q.data && !rows.length ? <p className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-muted-foreground">No payments match these filters.</p> : null}
      {rows.length ? <>
        <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-muted-foreground">
              <tr>{["Date", "Company", "Paid by", "Item", "Price", "Promo", "Paid", "Status", "Stripe"].map((h) => <th key={h} className={cn("px-3 py-3 font-semibold", ["Price", "Paid"].includes(h) && "text-right")}>{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => <tr key={r.id} className="align-top">
                <td className="nums whitespace-nowrap px-3 py-3 text-muted-foreground">{when(r)}</td>
                <td className="px-3 py-3"><Company r={r} /></td>
                <td className="px-3 py-3"><p className="text-ink">{r.payer_name ?? "—"}</p><p className="break-all text-xs text-muted-foreground">{r.payer_email}</p></td>
                <td className="px-3 py-3"><Item r={r} /></td>
                <td className="nums px-3 py-3 text-right text-muted-foreground">{r.list_cents == null ? "—" : formatCents(r.list_cents)}</td>
                <td className="px-3 py-3"><Promo r={r} /></td>
                <td className="nums px-3 py-3 text-right font-semibold text-ink">{formatCents(r.amount_cents)}</td>
                <td className="px-3 py-3"><Status s={r.status} /></td>
                <td data-tour="admin-pay-stripe" className="px-3 py-3"><StripeLink r={r} /></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <ul className="space-y-3 md:hidden">
          {rows.map((r) => <li key={r.id} className="space-y-2 rounded-xl border border-border bg-surface p-4 text-sm">
            <div className="flex items-start justify-between gap-2"><Item r={r} /><Status s={r.status} /></div>
            <Company r={r} />
            <p className="text-muted-foreground"><span className="text-ink">{r.payer_name ?? "—"}</span> <span className="break-all text-xs">{r.payer_email}</span></p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 nums">
              {r.list_cents != null ? <span className="text-muted-foreground">Price {formatCents(r.list_cents)}</span> : null}
              <Promo r={r} />
              <span className="font-semibold text-ink">Paid {formatCents(r.amount_cents)}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground"><span className="nums">{when(r)}</span><StripeLink r={r} /></div>
          </li>)}
        </ul>
        {pages > 1 ? <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="nums">Page {page} of {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div> : null}
      </> : null}
    </PageContainer>
  );
}
