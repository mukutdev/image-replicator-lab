import { describe, expect, it } from "vitest";
import { campaignStats, pool, tierCounts, type Outreach } from "./recruit";

describe("AI Recruit", () => {
  it("finds 24 candidates: 8 Strong, 11 Good, 5 Potential", () => {
    expect(tierCounts(pool)).toEqual({ total: 24, Strong: 8, Good: 11, Potential: 5 });
  });
  it("funnel numbers add up", () => {
    const o = (stage: Outreach["stage"]) => ({ stage }) as Outreach;
    const s = campaignStats([o("Contacted"), o("Replied"), o("Interview"), o("Hired"), o("Not a fit")]);
    expect(s).toEqual({ contacted: 5, replied: 4, interested: 2, hired: 1 });
  });
});
