import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn(), from: vi.fn(), functions: { invoke: vi.fn() } } }));
import { supabase } from "@/integrations/supabase/client";
import { PRICING, applyPlans, applyPrices, applyIncludes } from "@/config/plans";
import { allowanceSchema, canContactPerson, packageRpc, verificationNoteSchema, planAccessSchema, requestAgencyVerification, adminAgencyQuery, contactedCandidatesQuery } from "./package-access";
import { AgencyVerificationRequired, createPlanCheckout, startPlanCheckout, postingOptionsSchema, planOfferSchema } from "./plans";
import { receiptItem } from "./payments";
import { hydratePackageFixtures } from "./package-fixtures.test-data";

beforeEach(() => { vi.clearAllMocks(); hydratePackageFixtures(); });
describe("UX-52 data contracts", () => {
  it("Blast carries its server interview allowance of 150", () => expect(PRICING.posts.standard.interviews).toBe(150));
  it("Advanced carries its server interview allowance of 275", () => expect(PRICING.posts.featured.interviews).toBe(275));
  it("price and label edits replace values rather than hard-coded packages", () => {
    applyPrices([{ key: "post_standard", label: "Updated package", cents: 12345, interviews_included: 182 }]);
    expect(PRICING.posts.standard).toMatchObject({ name: "Updated package", price: 123.45, interviews: 182 });
  });
  it("blank server includes clear old lists", () => { applyIncludes([{ key: "post_standard", includes: [] }]); expect(PRICING.posts.standard.includes).toEqual([]); });
  it("plans preserve trial, verification and ordered server features", () => {
    applyPlans([{ key: "recruiter_pro", label: "Agency", max_active_posts: null, interviews_included: 500, whatsapp_jobs_per_day: 2, trial_days: 7, verified_only: true, features: ["B", "A"] }]);
    expect(PRICING.monthly.find(p => p.id === "recruiter_pro")).toMatchObject({ trialDays: 7, verifiedOnly: true, interviews: 500, includes: ["B", "A"] });
    expect(planOfferSchema.parse({ key: "recruiter_pro", label: "Agency", price_cents: 45000, trial_days: 7, verified_only: true })).toMatchObject({ trial_days: 7, verified_only: true });
  });
  it("keeps the server six-month free-post reason and next date", () => {
    const reason = "One free post every 6 months. Your next free post is available on May 29, 2027.";
    expect(postingOptionsSchema.parse({ free: { allowed: false, reason }, standard_cents: 8900, featured_cents: 14900, pack: {} }).free).toEqual({ allowed: false, reason });
  });
  it("receipt retains returned label and paid amount independently of current pricing", () => expect(receiptItem({ product: "featured", label: "Purchased Advanced", kind: "post" })).toBe("Purchased Advanced · 30 days"));
});
describe("free new-contact allowance", () => {
  const spent = allowanceSchema.parse({ paying: false, used: 1, limit: 1, can_contact_new: false });
  it("one unused free contact is available", () => expect(canContactPerson({ ...spent, used: 0, can_contact_new: true }, {})).toBe(true));
  it("a spent free contact cannot contact new people", () => expect(canContactPerson(spent, {})).toBe(false));
  it("an existing contact remains enabled", () => expect(canContactPerson(spent, { contacted: true })).toBe(true));
  it("an applicant remains enabled", () => expect(canContactPerson(spent, { applied: true })).toBe(true));
  it("an invitee remains enabled", () => expect(canContactPerson(spent, { invited: true })).toBe(true));
  it("company-wide contact membership remains enabled", () => expect(canContactPerson(spent, {}, true)).toBe(true));
  it("unknown allowance never grants a new contact", () => expect(canContactPerson(undefined, {})).toBe(false));
  it("paying uses server can_contact_new, not an invented client limit", () => expect(canContactPerson({ ...spent, paying: true, can_contact_new: true }, {})).toBe(true));
  it("membership includes company applicants, invitations and conversations", async () => {
    const eq = vi.fn().mockReturnThis(), order = vi.fn().mockReturnThis();
    vi.mocked(supabase.from).mockImplementation((table: string) => ({ select: () => ({ eq, order, range: async () => ({ data: [{ candidate_id: table }], error: null }) }) }) as never);
    const q = contactedCandidatesQuery("user", "company");
    const ids = await q.queryFn?.({} as never);
    expect(ids).toEqual(new Set(["applications", "job_invites", "conversations"]));
    expect(eq).toHaveBeenCalledWith("company_id", "company");
    expect(eq).toHaveBeenCalledWith("jobs.company_id", "company");
  });
});
describe("verification and checkout", () => {
  it("verification notes accept 500 characters, not 501", () => { expect(verificationNoteSchema.safeParse("a".repeat(500)).success).toBe(true); expect(verificationNoteSchema.safeParse("a".repeat(501)).success).toBe(false); });
  it("request sends the note through the supplied RPC", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: { status: "requested" }, error: null } as never);
    await requestAgencyVerification("Agency website");
    expect(supabase.rpc).toHaveBeenCalledWith("request_agency_verification", { _note: "Agency website" });
  });
  it("trial access accepts 7 days but rejects fractions and out-of-range days", () => {
    expect(planAccessSchema.safeParse({ trial_days: 7, verified_only: true }).success).toBe(true);
    for (const days of [-1, 1.5, 31]) expect(planAccessSchema.safeParse({ trial_days: days, verified_only: false }).success).toBe(false);
  });
  it("checkout preserves zero trial days for an existing company's plan", async () => {
    (globalThis as { window?: unknown }).window ??= { location: { origin: "https://app.test" } };
    const r = await createPlanCheckout("recruiter_pro", undefined, async () => ({ data: { url: "https://stripe.test", trial_days: 0 }, error: null }));
    expect(r?.trial_days).toBe(0);
  });
  it("checkout needs_verification is an actionable response even with ok false", async () => {
    const invoke = async () => ({ data: { ok: false, needs_verification: true }, error: null });
    expect((await createPlanCheckout("recruiter_pro", undefined, invoke))?.needs_verification).toBe(true);
    await expect(startPlanCheckout("recruiter_pro", undefined, invoke)).rejects.toBeInstanceOf(AgencyVerificationRequired);
  });
  it("RPC errors are shown unchanged", async () => { vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: { message: "Choose a Blast post to contact more." } } as never); await expect(packageRpc("my_contact_allowance")).rejects.toThrow("Choose a Blast post to contact more."); });
  it("admin status tabs pass the exact filter", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: [], error: null } as never);
    for (const status of ["requested", "verified", "rejected", "all"]) { await adminAgencyQuery("admin", status).queryFn?.({} as never); expect(supabase.rpc).toHaveBeenLastCalledWith("admin_agency_verifications", { _status: status }); }
  });
});