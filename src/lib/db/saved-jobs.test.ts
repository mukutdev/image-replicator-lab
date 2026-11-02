import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ user: "11111111-1111-4111-8111-111111111111" as string | null, calls: [] as unknown[][] }));
vi.mock("@/lib/auth-session", () => ({ sessionUser: async () => state.user ? { id: state.user } : null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => {
    state.calls.push(["from", table]);
    const chain = {
      insert: (data: unknown) => { state.calls.push(["insert", data]); return chain; },
      delete: () => { state.calls.push(["delete"]); return chain; },
      eq: (key: string, value: string) => { state.calls.push(["eq", key, value]); return chain; },
      then: (resolve: (value: unknown) => unknown) => resolve({ data: [], error: null }),
    };
    return chain;
  },
} }));
import { setJobSaved } from "./saved-jobs";
const job = "22222222-2222-4222-8222-222222222222";
beforeEach(() => { state.calls = []; state.user = "11111111-1111-4111-8111-111111111111"; });
describe("own saved jobs", () => {
  it("inserts job_id and current session user_id", async () => {
    await setJobSaved(job, true);
    expect(state.calls).toContainEqual(["insert", { user_id: state.user, job_id: job }]);
  });
  it("deletes only the current user's row for the selected job", async () => {
    await setJobSaved(job, false);
    expect(state.calls).toContainEqual(["eq", "user_id", state.user]);
    expect(state.calls).toContainEqual(["eq", "job_id", job]);
  });
  it("does not write while signed out", async () => {
    state.user = null;
    await expect(setJobSaved(job, true)).rejects.toThrow("Please sign in to save jobs.");
    expect(state.calls).toEqual([]);
  });
});