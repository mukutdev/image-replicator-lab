import { useSyncExternalStore } from "react";
import { categoryLabel, type Subcategory } from "@/config/categories";
import type { CategoryValue } from "@/components/jobsanytime/CategoryPicker";

/** Candidate's preferred categories (mock, in memory). */
let prefs: CategoryValue[] = [
  { category: "retail-showroom-sales", sub: "showroom-sales" },
  { category: "office-clerical" },
];
const subs = new Set<() => void>();
export const setPreferredCategories = (next: CategoryValue[]) => { prefs = next; subs.forEach((f) => f()); };
export const usePreferredCategories = () =>
  useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => prefs, () => prefs);

/** Mock matching signal: category match is one reason among others. */
export function categorySignal(job: { category: string; subcategory?: string | undefined }, list: CategoryValue[] = prefs) {
  const exact = list.find((p) => p.category === job.category && p.sub && p.sub === job.subcategory);
  if (exact) return { score: 2, reason: `In your preferred field: ${categoryLabel(job.category, job.subcategory)}` };
  if (list.some((p) => p.category === job.category)) return { score: 1, reason: `In your preferred category: ${categoryLabel(job.category)}` };
  return { score: 0, reason: null };
}
export type { Subcategory };
