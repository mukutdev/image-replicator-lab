import { describe, expect, it } from "vitest";
import { findMarket, markets, suggestAddresses } from "@/mocks/markets";

describe("markets", () => {
  it("has all 81 JobsAnytime locations (80 + Brooklyn, NY, Dec 14)", () => {
    expect(markets).toHaveLength(81);
  });
  it("maps a Lakewood address to the Lakewood, NJ market", () => {
    expect(findMarket("120 Clifton Ave, Lakewood, NJ 08701")?.name).toBe("Lakewood, NJ");
  });
  it("leaves an unknown place unmapped", () => {
    expect(findMarket("Hackensack, NJ 07601")).toBeUndefined();
  });
  it("suggests configured communities without fabricated street numbers", () => {
    expect(suggestAddresses("Lakewood")).toEqual(["Lakewood, NJ 08701"]);
    expect(suggestAddresses("987 Madeup Street")).toEqual([]);
  });
});
