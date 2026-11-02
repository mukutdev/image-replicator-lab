import { describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn(async () => ({ error: null, data: { total: 1001, by_market: { "lakewood-nj": 1001 }, by_category: { "office-clerical": 1001 }, by_subcategory: { bookkeeping: 4 } } })));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { listLiveFacets } from "./jobs";
describe("real public facet counts", () => {
  it("uses one public_job_counts call for total and every facet beyond 1000", async () => {
    const facets = await listLiveFacets();
    expect(facets.markets["lakewood-nj"]).toBe(1001);
    expect(facets.total).toBe(1001);
    expect(facets.categories["office-clerical"]).toBe(1001);
    expect(facets.subs["bookkeeping"]).toBe(4);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("public_job_counts");
  });
});