import { describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ filters: [] as unknown[][] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  const chain = {
    select: () => chain,
    eq: (key: string, value: unknown) => { state.filters.push([key, value]); return chain; },
    gt: (key: string, value: unknown) => { state.filters.push([key, value]); return chain; },
    order: () => chain,
    range: async (start: number) => ({ error: null, data: Array.from({ length: start === 0 ? 1000 : 1 }, () => ({ category_slug: "office-clerical", subcategory_slug: null, market_slug: "lakewood-nj" })) }),
  };
  return chain;
} } }));
import { listLiveFacets } from "./jobs";
describe("real public facet counts", () => {
  it("counts beyond 1000 while excluding sample and non-active jobs", async () => {
    const facets = await listLiveFacets();
    expect(facets.markets["lakewood-nj"]).toBe(1001);
    expect(state.filters).toContainEqual(["is_demo", false]);
    expect(state.filters).toContainEqual(["status", "active"]);
    expect(state.filters.some(([key]) => key === "expires_at")).toBe(true);
  });
});