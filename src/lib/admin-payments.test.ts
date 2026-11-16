import { describe, expect, it } from "vitest";
import { fetchAllPayments, paymentsCsv, stripeUrl, type AdminPayment } from "@/lib/admin-payments";

describe("Stripe links", () => {
  it("test payments use /test/payments", () => expect(stripeUrl({ livemode: false, stripe_payment_intent: "pi_1", stripe_invoice_id: "in_1" })).toBe("https://dashboard.stripe.com/test/payments/pi_1"));
  it("live invoice-only uses /invoices", () => expect(stripeUrl({ livemode: true, stripe_payment_intent: null, stripe_invoice_id: "in_1" })).toBe("https://dashboard.stripe.com/invoices/in_1"));
  it("none without references", () => expect(stripeUrl({ livemode: true, stripe_payment_intent: null, stripe_invoice_id: null })).toBeNull());
});

describe("CSV export", () => {
  it("loops every page of 200", async () => {
    const offsets: number[] = [];
    const row = { id: "x" } as AdminPayment;
    const rows = await fetchAllPayments({ status: "paid", kind: null, search: "", days: 90, promoOnly: false }, async (_f, _l, o) => {
      offsets.push(o);
      return { total_count: 450, summary: { paid_count: 0, paid_cents: 0, discount_cents: 0, promo_count: 0, test_mode_count: 0 }, rows: Array(o < 400 ? 200 : 50).fill(row) };
    });
    expect(offsets).toEqual([0, 200, 400]);
    expect(rows).toHaveLength(450);
  });
  it("quotes commas", () => expect(paymentsCsv([{ created_at: "2026-11-01T00:00:00Z", paid_at: null, company_name: "A, B", product: "standard", amount_cents: 6900, list_cents: 8900, discount_cents: 2000, promo_code: "X", status: "paid", livemode: false, stripe_payment_intent: null, stripe_invoice_id: null } as AdminPayment]).split("\n")[1]).toContain('"A, B"'));
});
