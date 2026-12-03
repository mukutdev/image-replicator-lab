// Shared by the payments and stripe-webhook functions: keeps company_subscriptions + plan payments in step with Stripe.
// Works with old and new Stripe API versions (period dates moved to subscription items; invoice.subscription moved to invoice.parent).
// deno-lint-ignore-file no-explicit-any
export async function stripeApi(path: string, key: string, params?: Record<string, string>) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key}`, ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: params ? new URLSearchParams(params) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${data?.error?.message ?? "error"}`);
  return data;
}

// A checkout counts as done when it was paid, or when a 100%-off promo code made it free.
export const sessionDone = (s: any) => s?.payment_status === "paid" || s?.payment_status === "no_payment_required";

// Discount from a promo code on a checkout session, and the code the employer typed (best effort).
export async function sessionDiscount(key: string, s: any): Promise<{ cents: number; code: string | null }> {
  const cents = Math.max(0, Number(s?.total_details?.amount_discount ?? 0) || 0);
  if (!cents) return { cents: 0, code: null };
  const d = Array.isArray(s?.discounts) ? s.discounts[0] : null;
  const promo = d?.promotion_code;
  if (promo && typeof promo === "object" && promo.code) return { cents, code: String(promo.code) };
  if (typeof promo === "string" && /^promo_[A-Za-z0-9]+$/.test(promo) && key) {
    try { const p = await stripeApi(`promotion_codes/${promo}`, key); return { cents, code: p?.code ? String(p.code) : promo }; }
    catch { return { cents, code: promo }; }
  }
  const coupon = typeof d?.coupon === "string" ? d.coupon : d?.coupon?.name ?? d?.coupon?.id ?? null;
  return { cents, code: coupon ? String(coupon) : null };
}

export function subscriptionPayload(sub: any, extra: Record<string, unknown> = {}) {
  const md = sub?.metadata ?? {};
  const item = sub?.items?.data?.[0];
  return {
    company_id: md.company_id, plan_key: md.plan_key, created_by: md.created_by ?? null,
    stripe_subscription_id: sub.id,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null,
    status: sub.status,
    price_cents: item?.price?.unit_amount ?? null,
    period_start: sub.current_period_start ?? item?.current_period_start ?? null,
    period_end: sub.current_period_end ?? item?.current_period_end ?? null,
    cancel_at_period_end: !!sub.cancel_at_period_end || (!!sub.cancel_at && sub.status !== "canceled"),
    canceled_at: sub.canceled_at ?? null,
    ended_at: sub.ended_at ?? null,
    livemode: !!sub.livemode,
    ...extra,
  };
}

// Only subscriptions we created (metadata company_id + plan_key) are synced.
export async function syncSubscription(admin: any, key: string, subOrId: any, extra: Record<string, unknown> = {}) {
  const sub = typeof subOrId === "string" ? await stripeApi(`subscriptions/${subOrId}`, key) : subOrId;
  if (!sub?.id || !sub?.metadata?.company_id || !sub?.metadata?.plan_key) return { skipped: true };
  const { data, error } = await admin.rpc("sync_company_subscription", { _s: subscriptionPayload(sub, extra) });
  if (error) throw new Error(`sync failed: ${error.message}`);
  return data;
}

export function invoiceSubscriptionId(inv: any): string | null {
  const s = inv?.subscription ?? inv?.parent?.subscription_details?.subscription
    ?? inv?.lines?.data?.find((l: any) => l?.subscription)?.subscription
    ?? inv?.lines?.data?.[0]?.parent?.subscription_item_details?.subscription ?? null;
  return typeof s === "string" ? s : s?.id ?? null;
}

export async function recordInvoice(admin: any, inv: any) {
  if (inv?.status !== "paid" || !/^in_[A-Za-z0-9]+$/.test(String(inv?.id ?? ""))) return { skipped: "not_paid" };
  const subId = invoiceSubscriptionId(inv);
  if (!subId) return { skipped: "no_subscription" };
  const { data, error } = await admin.rpc("record_plan_invoice", {
    _stripe_subscription_id: subId, _invoice_id: inv.id, _amount_cents: inv.amount_paid ?? 0,
    _paid_at: inv.status_transitions?.paid_at ?? inv.created ?? null, _livemode: !!inv.livemode, _billing_reason: inv.billing_reason ?? null,
  });
  if (error) throw new Error(`invoice failed: ${error.message}`);
  return data;
}

// Subscription + its recent paid invoices (renewals become payment rows with receipts).
export async function syncWithInvoices(admin: any, key: string, subId: string) {
  const r = await syncSubscription(admin, key, subId);
  const list = await stripeApi(`invoices?subscription=${encodeURIComponent(subId)}&limit=6`, key);
  for (const inv of list?.data ?? []) await recordInvoice(admin, inv);
  return r;
}
