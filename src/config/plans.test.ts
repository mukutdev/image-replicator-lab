import { beforeEach, describe, expect, it } from "vitest";
import { canHideSalary, findPlan, PRICING, unlocksCandidateSearch } from "./plans";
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
  it("only Recruiter Agency unlocks candidate search", () => {
    expect(unlocksCandidateSearch("none")).toBe(false);
    expect(unlocksCandidateSearch("employer_monthly")).toBe(false);
    expect(unlocksCandidateSearch("recruiter_pro")).toBe(false);
    expect(unlocksCandidateSearch("recruiter_agency")).toBe(true);
  });
  it("free posts can't hide salary; paid posts can", () => {
    expect(canHideSalary("free")).toBe(false);
    expect(canHideSalary("standard")).toBe(true);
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
