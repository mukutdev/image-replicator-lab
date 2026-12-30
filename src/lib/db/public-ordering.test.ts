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
    select: (cols: string) => { state.calls.push(["select", cols]); return chain; },
    eq: (key: string, value: string) => { state.calls.push([key, value]); if (key === "post_type") rows = rows.filter(r => r.post_type === value); return chain; },
    neq: (key: string, value: string) => { if (key === "post_type") rows = rows.filter(r => r.post_type !== value); return chain; },
    gt: (key: string) => { state.calls.push(["gt", key]); return chain; },
    gte: (key: string, value: string) => { state.calls.push(["gte", key, value]); return chain; },
    order: (key: string) => { if (key === "published_at") rows.sort((a, b) => b.published_at.localeCompare(a.published_at)); return chain; },
    then: (res: (v: unknown) => unknown) => Promise.resolve({ data: null, count: rows.length, error: null }).then(res),
    range: async (start: number, end: number) => ({ data: rows.slice(start, end + 1), count: rows.length, error: null }),
  };
  return chain;
} } }));
import { listPublicJobs, listHomeJobs } from "./jobs";
beforeEach(() => { state.calls = []; });
describe("public ordering before pagination", () => {
  it("requests only the specified card projection, never description", async () => {
    await listPublicJobs();
    expect(state.calls.filter(c => c[0] === "select").map(c => c[1])).toEqual(Array(2).fill("id, slug, title, company:companies(name, logo_url, slug), city, state, market_slug, category_slug, work_arrangement, employment_type, salary_min, salary_max, salary_period, hide_salary, post_type, published_at, is_demo, experience_level, referral_bonus, employer_label, commission_only"));
  });
  it("uses active status and excludes expired jobs", async () => {
    await listPublicJobs();
    expect(state.calls).toContainEqual(["status", "active"]);
    expect(state.calls.filter(c => c[0] === "gt" && c[1] === "expires_at")).toHaveLength(2);
  });
  it("rounds a posted-date filter to the hour", async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-02T07:06:51Z"));
    await listPublicJobs({ postedWithinDays: 1 });
    expect(state.calls).toContainEqual(["gte", "published_at", "2026-11-01T07:00:00.000Z"]);
    vi.useRealTimers();
  });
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