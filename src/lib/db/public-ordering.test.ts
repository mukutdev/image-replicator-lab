import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ rows: [
  { id: "featured-old", post_type: "featured", published_at: "2026-09-01" },
  { id: "free-new", post_type: "free", published_at: "2026-11-01" },
  { id: "standard-old", post_type: "standard", published_at: "2026-10-01" },
  { id: "featured-new", post_type: "featured", published_at: "2026-10-15" },
], calls: [] as unknown[][] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  let rows = [...state.rows];
  const chain = {
    select: () => chain,
    eq: (key: string, value: string) => { state.calls.push([key, value]); if (key === "post_type") rows = rows.filter(r => r.post_type === value); return chain; },
    neq: (key: string, value: string) => { if (key === "post_type") rows = rows.filter(r => r.post_type !== value); return chain; },
    gt: () => chain,
    order: (key: string) => { if (key === "published_at") rows.sort((a, b) => b.published_at.localeCompare(a.published_at)); return chain; },
    range: async (start: number, end: number) => ({ data: rows.slice(start, end + 1), count: rows.length, error: null }),
  };
  return chain;
} } }));
import { listPublicJobs, listHomeJobs } from "./jobs";
beforeEach(() => { state.calls = []; });
describe("public ordering before pagination", () => {
  it("fills page boundaries from Featured then all remaining types newest", async () => {
    const first = await listPublicJobs({ pageSize: 3 });
    expect(first.rows.map(r => r.id)).toEqual(["featured-new", "featured-old", "free-new"]);
    expect(first.total).toBe(4);
    expect((await listPublicJobs({ pageSize: 3, page: 2 })).rows.map(r => r.id)).toEqual(["standard-old"]);
  });
  it("applies the same order to category and location reads", async () => {
    expect((await listPublicJobs({ category: "finance", markets: [] })).rows[0]?.id).toBe("featured-new");
    expect(state.calls).toContainEqual(["category_slug", "finance"]);
  });
  it("orders home Featured first then newest", async () => expect((await listHomeJobs()).map(r => r.id)).toEqual(["featured-new", "featured-old", "free-new", "standard-old"]));
  it("Newest ignores plan type", async () => expect((await listPublicJobs({ sort: "newest" })).rows.map(r => r.id)).toEqual(["free-new", "featured-new", "standard-old", "featured-old"]));
});