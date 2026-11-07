import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock("@/lib/auth-session", () => ({ sessionUser: async () => ({ id: "11111111-1111-4111-8111-111111111111" }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  const chain = {
    select: () => chain,
    eq: (key: string, value: unknown) => { state.calls.push(["eq", key, value]); return chain; },
    neq: (key: string, value: unknown) => { state.calls.push(["neq", key, value]); return chain; },
    order: () => chain,
    range: (from: number, to: number) => { state.calls.push(["range", from, to]); return chain; },
    then: (resolve: (v: unknown) => unknown) => resolve({ data: [], error: null, count: 0 }),
  };
  return chain;
} } }));
import { listMyApplications } from "./applications";
beforeEach(() => { state.calls = []; });
describe("candidate application filters", () => {
  it("filters active jobs before 20-row pagination", async () => {
    await listMyApplications(2, "active");
    expect(state.calls).toContainEqual(["eq", "job.status", "active"]);
    expect(state.calls).toContainEqual(["range", 20, 39]);
    expect(state.calls.findIndex(c => c[1] === "job.status")).toBeLessThan(state.calls.findIndex(c => c[0] === "range"));
  });
  it("filters closed jobs without discarding real applications to expired jobs", async () => {
    await listMyApplications(1, "closed");
    expect(state.calls).toContainEqual(["neq", "job.status", "active"]);
    expect(state.calls).toContainEqual(["eq", "job.is_demo", false]);
  });
});