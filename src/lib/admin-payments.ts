import { z } from "zod";
import { adminRpc } from "@/lib/admin-rpc";

const num = z.number().nullable().transform((v) => v ?? 0);
const str = z.string().nullable().optional().transform((v) => v ?? null);
export const adminPaymentRow = z.object({
  id: z.string(), created_at: z.string(), paid_at: str, status: z.string(),
  company_id: str, company_name: str, company_demo: z.boolean().nullable().optional().transform((v) => !!v),
  payer_name: str, payer_email: str, product: z.string(), product_label: str, product_kind: str,
  job_id: str, job_title: str, job_slug: str,
  amount_cents: num, list_cents: z.number().nullable().optional().transform((v) => v ?? null), discount_cents: num.optional().transform((v) => v ?? 0),
  promo_code: str, currency: z.string().nullable().optional().transform((v) => v ?? "usd"),
  livemode: z.boolean().nullable().optional().transform((v) => !!v),
  stripe_payment_intent: str, stripe_invoice_id: str, subscription_id: str,
  is_renewal: z.boolean().nullable().optional().transform((v) => !!v),
});
export type AdminPayment = z.infer<typeof adminPaymentRow>;
const resultSchema = z.object({
  total_count: num.optional().transform((v) => v ?? 0),
  summary: z.object({ paid_count: num, paid_cents: num, discount_cents: num, promo_count: num, test_mode_count: num }).partial().nullable().optional()
    .transform((s) => ({ paid_count: s?.paid_count ?? 0, paid_cents: s?.paid_cents ?? 0, discount_cents: s?.discount_cents ?? 0, promo_count: s?.promo_count ?? 0, test_mode_count: s?.test_mode_count ?? 0 })),
  rows: z.array(adminPaymentRow).nullable().optional().transform((v) => v ?? []),
});

export type PaymentFilters = { status: string | null; kind: string | null; search: string; days: number; promoOnly: boolean };
export const PAGE = 50;

export async function fetchAdminPayments(f: PaymentFilters, limit: number, offset: number) {
  const raw = await adminRpc("admin_payments", {
    _status: f.status as string, _product_kind: f.kind as string, _search: (f.search.trim() || null) as string,
    _days: f.days, _promo_only: f.promoOnly, _limit: limit, _offset: offset,
  });
  return resultSchema.parse(raw ?? {});
}

/** Stripe dashboard link: payment intent first, otherwise invoice; test/ when not live. */
export function stripeUrl(r: Pick<AdminPayment, "livemode" | "stripe_payment_intent" | "stripe_invoice_id">): string | null {
  const base = `https://dashboard.stripe.com/${r.livemode ? "" : "test/"}`;
  if (r.stripe_payment_intent) return `${base}payments/${r.stripe_payment_intent}`;
  if (r.stripe_invoice_id) return `${base}invoices/${r.stripe_invoice_id}`;
  return null;
}

const cents = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2));
const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
/** CSV with the table's columns. */
export function paymentsCsv(rows: AdminPayment[]): string {
  const head = ["Date", "Company", "Paid by", "Email", "Item", "Renewal", "Job", "Price", "Promo code", "Discount", "Paid", "Status", "Stripe"];
  const lines = rows.map((r) => [
    (r.paid_at ?? r.created_at).slice(0, 10), r.company_name ?? "", r.payer_name ?? "", r.payer_email ?? "", r.product_label ?? r.product,
    r.is_renewal ? "yes" : "", r.job_title ?? "", cents(r.list_cents), r.promo_code ?? "", r.discount_cents ? cents(r.discount_cents) : "",
    cents(r.amount_cents), r.status, stripeUrl(r) ?? "",
  ].map((v) => cell(String(v))).join(","));
  return [head.join(","), ...lines].join("\n");
}

/** Every page for the current filters (200 at a time). */
export async function fetchAllPayments(f: PaymentFilters, fetchPage = fetchAdminPayments): Promise<AdminPayment[]> {
  const all: AdminPayment[] = [];
  for (let offset = 0; offset < 100_000; offset += 200) {
    const r = await fetchPage(f, 200, offset);
    all.push(...r.rows);
    if (r.rows.length < 200 || all.length >= r.total_count) break;
  }
  return all;
}
