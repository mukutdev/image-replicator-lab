import { describe, expect, it } from "vitest";
import { DEFAULT_PRICING, priceFor } from "./pricing";

describe("job posting pricing", () => {
  it("one-time posting costs the regular $100", () => {
    expect(priceFor("one_time_posting", 100, DEFAULT_PRICING).total).toBe(100);
  });
  it("recurring posting is $82 with $18 off (18%)", () => {
    const p = priceFor("recurring_posting", 100, DEFAULT_PRICING);
    expect(p.total).toBe(82);
    expect(p.discount).toBe(18);
  });
  it("discount never applies to boosts or other upgrades", () => {
    expect(priceFor("featured_boost", 29, DEFAULT_PRICING).total).toBe(29);
    expect(priceFor("other_upgrade", 50, DEFAULT_PRICING).discount).toBe(0);
  });
});
