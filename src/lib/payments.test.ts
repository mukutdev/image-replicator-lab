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
  it("retries pending responses every 2s, up to 5 times", async () => {
    let calls = 0;
    const waits: number[] = [];
    await confirmPayment("cs_1", {
      invoke: () => { calls++; return ok(calls < 3 ? { status: "pending" } : { status: "paid" }); },
      delay: (ms) => { waits.push(ms); return Promise.resolve(); },
    });
    expect(calls).toBe(3);
    expect(waits).toEqual([2000, 2000]);
  });
  it("gives up with a friendly error after 5 pending attempts", async () => {
    let calls = 0;
    await expect(
      confirmPayment("cs_1", { invoke: () => { calls++; return ok({ status: "pending" }); }, delay: () => Promise.resolve() }),
    ).rejects.toThrow(/still confirming/i);
    expect(calls).toBe(5);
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
    expect(paymentProductLabel("standard")).toBe("Standard post");
    expect(paymentProductLabel("featured")).toBe("Featured post");
    expect(paymentStatusLabel("paid")).toBe("Paid");
    expect(paymentStatusLabel("failed")).toBe("Failed");
    expect(paymentStatusLabel("weird")).toBe("weird");
  });
});
