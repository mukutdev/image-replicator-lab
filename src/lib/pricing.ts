import { useSyncExternalStore } from "react";

/** Products the recurring discount may apply to. Only the recurring job posting is ever discounted. */
export type PricedProduct = "one_time_posting" | "recurring_posting" | "featured_boost" | "other_upgrade";

export interface PricingSettings { regularPrice: number; discountPct: number }

export const DEFAULT_PRICING: PricingSettings = { regularPrice: 100, discountPct: 18 };
export const PERIOD_DAYS = 30;

export function priceFor(product: PricedProduct, base: number, s: PricingSettings) {
  if (product !== "recurring_posting") return { regular: base, discount: 0, total: base };
  const discount = Math.round(base * s.discountPct) / 100;
  return { regular: base, discount, total: Math.round((base - discount) * 100) / 100 };
}

export const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export function addDays(d: Date, days: number) { const x = new Date(d); x.setDate(x.getDate() + days); return x; }
export const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// Tiny in-memory store so the admin Pricing page drives the employer checkout (mock, resets on reload).
let state: PricingSettings = DEFAULT_PRICING;
const subs = new Set<() => void>();
export function setPricing(p: PricingSettings) { state = p; subs.forEach((f) => f()); }
export function usePricing() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state, () => DEFAULT_PRICING);
}
