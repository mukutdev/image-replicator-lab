import { hydratePackageFixtures } from "@/lib/package-fixtures.test-data";
import { beforeEach, describe, expect, it } from "vitest";
import { dashboardPlanLine, employerPlanSchema, packHistoryText, perPost, planStatusLabel, planUsable, postsLimit, safeReturnPath, startPackCheckout, startPlanCheckout } from "./plans";
import { receiptItem } from "./payments";
import { pooledUsageText } from "./prescreen";

(globalThis as { window?: unknown }).window ??= { location: { origin: "https://x.test" } };

describe("plans and packs", () => {
  it("return paths must stay inside /employer/", () => {
    expect(safeReturnPath("/employer/jobs/new?step=payment")).toBe("/employer/jobs/new?step=payment");
    expect(safeReturnPath("https://evil.test/employer/")).toBe("/employer/billing");
    expect(safeReturnPath("/admin")).toBe("/employer/billing");
  });
  it("plan checkout sends plan, agree and origin", async () => {
    let seen: Record<string, unknown> = {};
    const url = await startPlanCheckout("employer_monthly", "/employer/billing", async (b) => { seen = b; return { data: { url: "https://stripe.test" }, error: null }; });
    expect(url).toBe("https://stripe.test");
    expect(seen).toEqual({ action: "create_plan_checkout", plan: "employer_monthly", agree: true, return_path: "/employer/billing", origin: window.location.origin });
  });
  it("pack checkout shows the server's error text", async () => {
    await expect(startPackCheckout("/employer/billing", async () => ({ data: { ok: false, message: "Add a company first." }, error: null }))).rejects.toThrow("Add a company first.");
  });
  it("posts and pack wording", () => {
    expect(postsLimit(1, 5)).toBe("1 of 5 active posts");
    expect(postsLimit(3, null)).toBe("Unlimited posts");
    expect(perPost({ key: "pack_3", label: "3-post pack", price_cents: 22500, quantity: 3 })).toBe("$75");
    expect(packHistoryText({ kind: "purchase", note: null, job_title: null })).toBe("Bought Pack posts");
    expect(packHistoryText({ kind: "used", note: null, job_title: "Bookkeeper" })).toBe("Used on Bookkeeper");
    expect(packHistoryText({ kind: "adjustment", note: "Refund", job_title: null })).toBe("Adjusted by support: Refund");
  });
  it("plan status pill", () => {
    expect(planStatusLabel({ status: "active", cancel_at_period_end: false, current_period_end: null })).toBe("Active");
    expect(planStatusLabel({ status: "past_due", cancel_at_period_end: false, current_period_end: null })).toBe("Payment problem");
    expect(planStatusLabel({ status: "active", cancel_at_period_end: true, current_period_end: "2026-12-14T12:00:00Z" })).toBe("Ends Dec 14, 2026");
  });
  it("plan can post only when the server says ok", () => {
    const base = { key: "employer_monthly", label: "Employer Monthly", status: "active", reason: null, active_posts: 5, max_active_posts: 5, featured_per_period: 0, featured_left: 0 };
    expect(planUsable({ ...base, can_post: "ok" })).toBe(true);
    expect(planUsable({ ...base, can_post: "limit" })).toBe(false);
    expect(planUsable(null)).toBe(false);
  });
  it("dashboard line hides when there is no plan and no pack posts", () => {
    const d = employerPlanSchema.parse({ company_id: "c", plan: null, pack_credits: 0 });
    expect(dashboardPlanLine(d)).toBe("");
    expect(dashboardPlanLine({ plan: null, pack_credits: 2 })).toBe("2 pack posts left");
  });
  it("receipt items for packs and plans", () => {
    expect(receiptItem({ product: "pack_3", kind: "pack", label: "Blast 3-pack", quantity: 3 })).toBe("Blast 3-pack · 3 posts");
    expect(receiptItem({ product: "employer_monthly", kind: "plan", label: "Employer Monthly", quantity: null })).toBe("Employer Monthly plan · monthly");
  });
  it("pooled interview wording", () => {
    expect(pooledUsageText({ pooled: true, plan_label: "Employer Monthly", voice_free: false, used: 4, allowance: 100 })).toBe("Interviews this month: 4 of 100 – shared across your Employer Monthly plan posts");
    expect(pooledUsageText({ pooled: true, plan_label: "Recruiter Pro", voice_free: true, used: 2, allowance: 50 })).toBe("Voice interviews are free. Video: 2 of 50 this month");
    expect(pooledUsageText({ pooled: false, used: 1, allowance: 30 })).toBeNull();
  });
});

beforeEach(hydratePackageFixtures);
