import { describe, expect, it } from "vitest";
import {
  confirmPayment,
  formatCents,
  isConfirmComplete,
  isConfirmPending,
  paymentProductLabel,
  paymentStatusLabel,
  PaymentsError,
  startCheckout,
  parsePaymentReceipt,
  receiptPlan,
} from "./payments";

const ok = (data: unknown) => Promise.resolve({ data, error: null });

describe("startCheckout", () => {
  it("returns the checkout url", async () => {
    const url = await startCheckout("job-1", "standard", "https://x.test", () => ok({ url: "https://stripe.test/cs_1" }));
    expect(url).toBe("https://stripe.test/cs_1");
  });
  it("sends action, job id, product and origin", async () => {
    let seen: Record<string, unknown> = {};
    await startCheckout("job-1", "featured", "https://x.test", (body) => { seen = body; return ok({ url: "u" }); });
    expect(seen).toEqual({ action: "create_checkout", job_id: "job-1", product: "featured", origin: "https://x.test" });
  });
  it("throws a PaymentsError when no url comes back", async () => {
    await expect(startCheckout("j", "standard", "o", () => ok({}))).rejects.toBeInstanceOf(PaymentsError);
  });
});

describe("confirmPayment", () => {
  it("does not treat an unknown response as confirmed payment", async () => {
    await expect(confirmPayment("cs_1", { invoke: () => ok({ status: "unknown" }) })).rejects.toThrow(/still confirming/i);
  });
  it("resolves on a complete response", async () => {
    await confirmPayment("cs_1", { invoke: () => ok({ ok: true }), delay: () => Promise.resolve() });
  });
  it("retries pending responses every 2s", async () => {
    let calls = 0;
    const waits: number[] = [];
    await confirmPayment("cs_1", {
      invoke: () => { calls++; return ok(calls < 3 ? { status: "pending" } : { status: "paid" }); },
      delay: (ms) => { waits.push(ms); return Promise.resolve(); },
    });
    expect(calls).toBe(3);
    expect(waits).toEqual([2000, 2000]);
  });
  it("gives up with a friendly error after 6 pending attempts", async () => {
    let calls = 0;
    await expect(
      confirmPayment("cs_1", { invoke: () => { calls++; return ok({ status: "pending" }); }, delay: () => Promise.resolve() }),
    ).rejects.toThrow(/still confirming/i);
    expect(calls).toBe(6);
  });
  it("retries HTTP 202 responses even if the body says ok", async () => {
    let calls = 0;
    const waits: number[] = [];
    await confirmPayment("cs", { invoke: async () => ({ data: { ok: true }, error: null, response: new Response("", { status: ++calls < 6 ? 202 : 200 }) }), delay: async (ms) => { waits.push(ms); } });
    expect(calls).toBe(6); expect(waits).toEqual([2000, 2000, 2000, 2000, 2000]);
  });
});

describe("receipt", () => {
  it("uses returned receipt values rather than current plan prices", () => {
    const receipt = parsePaymentReceipt({ job_title: "Bookkeeper", product: "featured", date: "2026-10-31", reference: "JA-123", amount_cents: 14900, email: "payer@example.test", test_mode: true });
    expect(formatCents(receipt.amount_cents)).toBe("$149.00"); expect(receipt.currency).toBe("USD"); expect(receipt.test_mode).toBe(true); expect(receipt.reference).toBe("JA-123");
  });
  it("does not invent a receipt if fields are missing", () => { expect(() => parsePaymentReceipt({ reference: "JA-123" })).toThrow(/receipt isn't ready/); });
  it("labels the purchased plan for thirty days", () => { expect(receiptPlan("featured")).toBe("Featured job post · 30 days"); expect(receiptPlan("standard")).toBe("Standard job post · 30 days"); });
});

describe("confirm response classification", () => {
  it.each([{ ok: true }, { paid: true }, { status: "paid" }, { status: "complete" }, { status: "succeeded" }])("complete: %o", (d) => {
    expect(isConfirmComplete(d)).toBe(true);
    expect(isConfirmPending(d)).toBe(false);
  });
  it.each([{ status: "pending" }, { status: "processing" }, { pending: true }])("pending: %o", (d) => {
    expect(isConfirmPending(d)).toBe(true);
    expect(isConfirmComplete(d)).toBe(false);
  });
});

describe("labels", () => {
  it("formats cents as dollars", () => {
    expect(formatCents(8900)).toBe("$89.00");
    expect(formatCents(14900)).toBe("$149.00");
  });
  it("labels products and statuses", () => {
    expect(paymentProductLabel("standard")).toBe("Standard post");
    expect(paymentProductLabel("featured")).toBe("Featured post");
    expect(paymentStatusLabel("paid")).toBe("Paid");
    expect(paymentStatusLabel("failed")).toBe("Failed");
    expect(paymentStatusLabel("weird")).toBe("weird");
  });
});
