import { describe, expect, it } from "vitest";
import { jobLocationName } from "./public-jobs";

describe("jobLocationName with several towns (Dec 24)", () => {
  it("shows every town as-is, without adding the state", () => {
    expect(jobLocationName({ city: "Lakewood, Brooklyn & Monsey", state: "NJ", market_slug: "lakewood-nj" })).toBe("Lakewood, Brooklyn & Monsey");
    expect(jobLocationName({ city: "Cedarhurst & Lakewood", state: "NY" })).toBe("Cedarhurst & Lakewood");
  });
  it("keeps one town as City, ST", () => {
    expect(jobLocationName({ city: "Monsey", state: "NY" })).toBe("Monsey, NY");
  });
});
