import { beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { aiContentQuery, aiUsageQuery, aiCost } from "./admin-ai-content";
beforeEach(() => rpc.mockReset());
describe("admin AI content contracts", () => {
  it("passes null for All and keeps queries user-scoped", async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    const q = aiContentQuery("admin-one", null);
    await (q.queryFn as () => Promise<unknown>)();
    expect(rpc).toHaveBeenCalledWith("admin_ai_content", { _type: null, _limit: 100 });
    expect(q.queryKey).not.toEqual(aiContentQuery("admin-two", null).queryKey);
  });
  it.each(["job_post", "outreach", "interview_summary"] as const)("filters %s at the server", async type => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    await (aiContentQuery("admin", type).queryFn as () => Promise<unknown>)();
    expect(rpc).toHaveBeenCalledWith("admin_ai_content", { _type: type, _limit: 100 });
  });
  it.each([7, 30, 90])("reads %i-day usage", async days => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    await (aiUsageQuery("admin", days).queryFn as () => Promise<unknown>)();
    expect(rpc).toHaveBeenCalledWith("admin_ai_usage", { _days: days });
  });
  it("preserves RPC errors", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "Admin access required." } });
    await expect((aiContentQuery("admin", null).queryFn as () => Promise<unknown>)()).rejects.toThrow("Admin access required.");
  });
  it("rejects invalid content rows", async () => {
    rpc.mockResolvedValueOnce({ data: [{ item_type: "invented" }], error: null });
    await expect((aiContentQuery("admin", null).queryFn as () => Promise<unknown>)()).rejects.toThrow();
  });
  it("distinguishes untracked cost from zero tracked cost", () => {
    expect(aiCost({ cost_usd: 0, tokens_in: 0, tokens_out: 0 })).toBe("not tracked");
    expect(aiCost({ cost_usd: 0, tokens_in: 10, tokens_out: 0 })).toBe("$0.00");
    expect(aiCost({ cost_usd: 1.25, tokens_in: 0, tokens_out: 0 })).toBe("$1.25");
  });
});