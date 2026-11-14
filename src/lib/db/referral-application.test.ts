import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ inserts: [] as Record<string, unknown>[], error: null as { message: string } | null }));
vi.mock("@/lib/auth-session", () => ({ sessionUser: async () => ({ id: "11111111-1111-4111-8111-111111111111" }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  const chain = { select: () => chain, eq: () => chain, delete: () => chain, insert: (row: Record<string, unknown>) => { state.inserts.push(row); return chain; }, maybeSingle: async () => ({ data: { is_demo: false }, error: null }), single: async () => ({ data: { id: "application", status: "applied" }, error: state.error }), then: (resolve: (value: unknown) => unknown) => resolve({ data: [], error: table === "applications" ? state.error : null }) };
  return chain;
} } }));
import { applyToJob, withdrawApplication } from "./applications";
import { readReferral, saveReferral } from "../referral-storage";
const job = "22222222-2222-4222-8222-222222222222";
beforeEach(() => { state.inserts = []; state.error = null; const values = new Map<string, string>(); vi.stubGlobal("localStorage", { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) }); });
describe("referral applications", () => {
  it("sends only the stored referral code and clears it on success", async () => { saveReferral(job, "ABC123"); await applyToJob(job); expect(state.inserts[0]).toMatchObject({ referral_code: "ABC123", job_id: job }); expect(state.inserts[0]).not.toHaveProperty("referrer_id"); expect(readReferral(job)).toBeUndefined(); });
  it("retains attribution when applying fails", async () => { saveReferral(job, "ABC123"); state.error = { message: "Failed" }; await expect(applyToJob(job)).rejects.toThrow(); expect(readReferral(job)).toBe("ABC123"); });
  it("does not add a referral field without a valid link", async () => { await applyToJob(job); expect(state.inserts[0]).not.toHaveProperty("referral_code"); });
  it("preserves the database withdrawal explanation", async () => { state.error = { message: "A referral bonus is due. This application cannot be withdrawn." }; await expect(withdrawApplication("application")).rejects.toThrow("A referral bonus is due. This application cannot be withdrawn."); });
});