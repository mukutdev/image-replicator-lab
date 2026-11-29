import { hydratePackageFixtures } from "@/lib/package-fixtures.test-data";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), functions: { invoke: vi.fn() } } }));
import { supabase } from "@/integrations/supabase/client";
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
  confirmPaymentReceipt,
  paidSessionReceipt,
  shortRef,
  isPaymentPending,
} from "./payments";

describe("short payment references", () => {
  it("uppercases the last eight characters of a normal Stripe ID", () => {
    expect(shortRef("cs_test_a1B2c37qk2m9xz")).toBe("JA-7QK2M9XZ");
  });
  it("keeps every character of an ID shorter than eight characters", () => {
    expect(shortRef("a1b2")).toBe("JA-A1B2");
  });
  it("shows an em dash for a null ID", () => {
    expect(shortRef(null)).toBe("—");
    expect(shortRef(undefined)).toBe("—");
    expect(shortRef("")).toBe("—");
  });
});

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
  it("ok:false is never a failure: it ends as a 'still confirming' pending error after 20 checks", async () => {
    let calls = 0;
    const err = await confirmPayment("cs_1", { invoke: () => { calls++; return ok({ ok: false }); }, delay: async () => {} }).catch((e) => e);
    expect(isPaymentPending(err)).toBe(true);
    expect(calls).toBe(20);
  });
  it("resolves on a complete response", async () => {
    await confirmPayment("cs_1", { invoke: () => ok({ ok: true }), delay: () => Promise.resolve() });
  });
  it("retries pending responses every 3s", async () => {
    let calls = 0;
    const waits: number[] = [];
    await confirmPayment("cs_1", {
      invoke: async () => { calls++; return { data: { ok: calls >= 3 }, error: null, response: new Response("", { status: calls < 3 ? 202 : 200 }) }; },
      delay: (ms) => { waits.push(ms); return Promise.resolve(); },
    });
    expect(calls).toBe(3);
    expect(waits).toEqual([3000, 3000]);
  });
  it("keeps checking for 60 s (20 attempts) then says it is still confirming", async () => {
    let calls = 0;
    await expect(
      confirmPayment("cs_1", { invoke: () => { calls++; return ok({ ok: false }); }, delay: () => Promise.resolve() }),
    ).rejects.toThrow("We're still confirming your payment with the bank. You'll get an email receipt as soon as it's done — you can close this page.");
    expect(calls).toBe(20);
  });
  it("retries HTTP 202 responses even if the body says ok", async () => {
    let calls = 0;
    const waits: number[] = [];
    await confirmPayment("cs", { invoke: async () => ({ data: { ok: true }, error: null, response: new Response("", { status: ++calls < 6 ? 202 : 200 }) }), delay: async (ms) => { waits.push(ms); } });
    expect(calls).toBe(6); expect(waits).toEqual([3000, 3000, 3000, 3000, 3000]);
  });
});

describe("receipt", () => {
  const payload = { product: "featured", amount_cents: 14900, currency: "usd", status: "paid", paid_at: "2026-10-31T07:00:00Z", test_mode: true, reference: "JA-123", job: { id: "job-1", title: "Bookkeeper", slug: "bookkeeper", status: "pending_approval" } };
  it("renders ok plus already_paid from the actual response without requiring email", async () => {
    const receipt = await confirmPaymentReceipt("cs", { invoke: () => ok({ ok: true, already_paid: true, job_id: "job-1", receipt: payload }) });
    expect(receipt.job_id).toBe("job-1"); expect(receipt.job_title).toBe("Bookkeeper"); expect(receipt.job?.status).toBe("pending_approval"); expect(receipt.email).toBeUndefined();
  });
  it("renders a newly confirmed ok response", async () => { expect((await confirmPaymentReceipt("cs", { invoke: () => ok({ ok: true, receipt: payload }) })).reference).toBe("JA-123"); });
  it("retries 202 then renders ok", async () => {
    let calls = 0;
    const receipt = await confirmPaymentReceipt("cs", { invoke: async () => ({ data: ++calls === 1 ? { ok: false } : { ok: true, receipt: payload }, error: null, response: new Response("", { status: calls === 1 ? 202 : 200 }) }), delay: async () => {} });
    expect(calls).toBe(2); expect(receipt.amount_cents).toBe(14900);
  });
  it("reads a 500 error body and does not show success without a paid fallback", async () => {
    await expect(confirmPaymentReceipt("cs", { invoke: async () => ({ data: null, error: { context: new Response(JSON.stringify({ error: "Stripe unavailable" }), { status: 500 }) } }), fallback: async () => null })).rejects.toThrow("Stripe unavailable");
  });
  it("shows success on confirmation failure when the session payment is already paid", async () => {
    const receipt = parsePaymentReceipt(payload);
    const result = await confirmPaymentReceipt("cs", { invoke: async () => ({ data: null, error: { message: "Network failed" } }), fallback: async (id) => id === "cs" ? receipt : null });
    expect(result.amount_cents).toBe(14900);
  });
  it("uses returned receipt values rather than current plan prices", () => {
    const receipt = parsePaymentReceipt({ job_title: "Bookkeeper", product: "featured", date: "2026-10-31", reference: "JA-123", amount_cents: 14900, email: "payer@example.test", test_mode: true });
    expect(formatCents(receipt.amount_cents)).toBe("$149.00"); expect(receipt.currency).toBe("USD"); expect(receipt.test_mode).toBe(true); expect(receipt.reference).toBe("JA-123");
  });
  it("does not invent a receipt if fields are missing", () => { expect(() => parsePaymentReceipt({ reference: "JA-123" })).toThrow(/receipt isn't ready/); });
  it("labels the purchased plan for thirty days", () => { expect(receiptPlan("featured")).toBe("Advanced · 30 days"); expect(receiptPlan("standard")).toBe("Blast · 30 days"); });
  it("parses a credit receipt with no job and labels it Interview credit", () => {
    const receipt = parsePaymentReceipt({ product: "credits", amount_cents: 2500, paid_at: "2026-11-07T10:00:00Z", reference: "AB12CD34EF", job: null, livemode: false });
    expect(receipt.product).toBe("credits"); expect(receipt.job_title).toBeNull(); expect(receipt.job).toBeNull(); expect(receipt.reference).toBe("AB12CD34EF");
    expect(receiptPlan("credits")).toBe("Interview credit");
  });
});

describe("recorded receipt reference", () => {
  it.each(["featured", "credits"])("uses the confirmation email reference for %s receipts", async (product) => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { status: "paid" }, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    vi.mocked(supabase.from).mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) } as never);
    const invoke = vi.fn().mockResolvedValue({ data: { ok: true, receipt: { product, date: "2026-11-07", reference: "AB12CD34EF", amount_cents: 2500 } }, error: null });
    const receipt = await paidSessionReceipt("cs_test_private_session", { invoke });
    expect(receipt?.reference).toBe("AB12CD34EF");
    expect(invoke).toHaveBeenCalledWith({ action: "confirm", session_id: "cs_test_private_session" });
    expect(JSON.stringify(receipt)).not.toContain("cs_test_private_session");
  });
  it("never accepts a raw session ID as a display reference", () => {
    expect(() => parsePaymentReceipt({ product: "credits", date: "2026-11-07", reference: "cs_test_private_session", amount_cents: 2500 })).toThrow(/receipt isn't ready/);
  });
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
    expect(paymentProductLabel("standard")).toBe("Blast");
    expect(paymentProductLabel("featured")).toBe("Advanced");
    expect(paymentStatusLabel("paid")).toBe("Paid");
    expect(paymentStatusLabel("failed")).toBe("Failed");
    expect(paymentStatusLabel("weird")).toBe("weird");
  });
});

it("checkout reports its recorded amount instead of current config", async () => {
 let cents: number | undefined;
 await startCheckout("job-1", "standard", "https://x.test", async () => ({ data: { url: "https://checkout.stripe.com/session", amount_cents: 9235 }, error: null }), amount => { cents = amount; });
 expect(cents).toBe(9235);
});

beforeEach(hydratePackageFixtures);
