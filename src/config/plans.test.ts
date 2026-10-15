import { beforeEach, describe, expect, it } from "vitest";
import { JOB_PACKS, planPrice, unlocksCandidateSearch } from "./plans";
import { buyPack, getAccount, postsLeftToday, resetAccount, startPlan, takePost } from "@/lib/employer-account";

describe("JobsAnytime pricing", () => {
  beforeEach(() => resetAccount({ credits: 0, plan: null }));
  it("job packs: 1 post $75, 2 posts $125, 5 posts $225", () => {
    expect(JOB_PACKS.map((p) => [p.posts, p.price])).toEqual([[1, 75], [2, 125], [5, 225]]);
  });
  it("Single Job Daily is $325 flexible or $299 auto-renew", () => {
    expect(planPrice("single_daily", "flexible")).toBe(325);
    expect(planPrice("single_daily", "auto")).toBe(299);
  });
  it("Recruiter plan is $475 flexible or $425 auto-renew", () => {
    expect(planPrice("recruiter", "flexible")).toBe(475);
    expect(planPrice("recruiter", "auto")).toBe(425);
  });
  it("only monthly plans unlock candidate search", () => {
    expect(unlocksCandidateSearch("pack")).toBe(false);
    expect(unlocksCandidateSearch("single_daily")).toBe(true);
    expect(unlocksCandidateSearch("recruiter")).toBe(true);
  });
  it("buying a 5-post pack adds 5 credits", () => {
    buyPack("pack_5");
    expect(getAccount().credits).toBe(5);
  });
  it("Recruiter plan allows 2 posts per day, then falls back to credits", () => {
    startPlan("recruiter", "auto");
    expect(takePost()).toBe("plan");
    expect(takePost()).toBe("plan");
    expect(postsLeftToday(getAccount())).toBe(0);
    expect(takePost()).toBe(null);
  });
});
