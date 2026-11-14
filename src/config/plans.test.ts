import { beforeEach, describe, expect, it } from "vitest";
import { applyPlans, canHideSalary, findPlan, PRICING } from "./plans";
import { buyPack, canUseFree, getAccount, resetAccount, startPlan, takeFreePost, takePost } from "@/lib/employer-account";

describe("JobsAnytime pricing (Oct 24 ladder)", () => {
  beforeEach(() => resetAccount({ credits: 0, freeActive: 0, plan: null }));
  it("per post: Free $0, Standard $89, Featured $149", () => {
    expect([PRICING.posts.free.price, PRICING.posts.standard.price, PRICING.posts.featured.price]).toEqual([0, 89, 149]);
  });
  it("3-post pack is $225 for Standard posts", () => {
    expect([PRICING.pack.posts, PRICING.pack.price, PRICING.pack.usableOn]).toEqual([3, 225, "standard"]);
  });
  it("monthly: Employer Monthly $199, Recruiter Pro $399, Recruiter Agency $799", () => {
    expect(PRICING.monthly.map((m) => [m.name, m.price])).toEqual([["Employer Monthly", 199], ["Recruiter Pro", 399], ["Recruiter Agency", 799]]);
    expect(findPlan("employer_monthly").maxActivePosts).toBe(5);
    expect(findPlan("employer_monthly").interviews).toBe(100);
  });
  it("add-ons: featured upgrade $60, extra WhatsApp round $35", () => {
    expect([PRICING.addOns.featuredUpgrade, PRICING.addOns.extraWhatsAppRound]).toEqual([60, 35]);
  });
  it("server plan limits and features replace the fallback values", () => {
    const before = structuredClone(findPlan("recruiter_pro"));
    applyPlans([{ key: "recruiter_pro", label: "Recruiter Pro", max_active_posts: 12, interviews_included: 75, whatsapp_jobs_per_day: null, features: ["Server feature"] }]);
    expect(findPlan("recruiter_pro")).toMatchObject({ maxActivePosts: 12, interviews: 75, whatsappJobsPerDay: null, includes: ["Server feature"] });
    Object.assign(findPlan("recruiter_pro"), before);
  });
  it("free posts can't hide salary; paid posts can", () => {
    expect(canHideSalary("free")).toBe(false);
    expect(canHideSalary("standard")).toBe(true);
  });
  it("preserves server feature order and clears features when the server returns none", () => {
    const plan = findPlan("employer_monthly");
    const before = structuredClone(plan);
    const row = { key: plan.id, max_active_posts: 5, interviews_included: 100, whatsapp_jobs_per_day: null };
    try {
      applyPlans([{ ...row, features: ["second", "first", "second"] }]);
      expect(plan.includes).toEqual(["second", "first", "second"]);
      applyPlans([{ ...row, features: [] }]);
      expect(plan.includes).toEqual([]);
      applyPlans([{ ...row, features: null }]);
      expect(plan.includes).toEqual([]);
    } finally {
      Object.assign(plan, before);
    }
  });
  it("one active free post per employer", () => {
    expect(takeFreePost()).toBe(true);
    expect(canUseFree(getAccount())).toBe(false);
    expect(takeFreePost()).toBe(false);
  });
  it("pack adds 3 credits; Employer Monthly stops at 5 active posts", () => {
    buyPack();
    expect(getAccount().credits).toBe(3);
    resetAccount({ credits: 0, plan: null });
    startPlan("employer_monthly");
    for (let i = 0; i < 5; i++) expect(takePost()).toBe("plan");
    expect(takePost()).toBe(null);
  });
});
