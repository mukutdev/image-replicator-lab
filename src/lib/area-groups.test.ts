import { describe, expect, it } from "vitest";
import { markets } from "@/mocks/markets";
import { AREA_GROUPS, groupForLocations, groupSearch, popularAreas, popularCategoriesByCount, popularSubcategories, searchLocFor } from "@/lib/area-groups";
import { featuredSectionTitle } from "@/lib/home-config";
import type { Category } from "@/config/categories";

const group = (id: string) => AREA_GROUPS.find((g) => g.id === id)!;
const state = (slug: string) => markets.find((m) => m.slug === slug)?.state;

describe("location groups", () => {
  it("every group market exists and a group never mixes states", () => {
    for (const g of AREA_GROUPS) {
      for (const m of g.markets) expect(state(m), `${g.id}: ${m}`).toBeTruthy();
      expect(new Set(g.markets.map(state)).size, g.id).toBe(1);
    }
  });

  it("Brooklyn is every Brooklyn neighborhood market", () => {
    expect([...group("brooklyn").markets].sort()).toEqual(["boro-park-ny", "brooklyn-ny", "flatbush-ny", "kensington-brooklyn", "marine-park-brooklyn", "seagate-brooklyn", "williamsburg-brooklyn"]);
  });

  it("Monsey area is Rockland County NY only; Lakewood area is NJ only", () => {
    expect([...group("monsey-area").markets].sort()).toEqual(["airmont-ny", "monsey-ny", "new-square-ny", "pomona-ny", "spring-valley-ny"]);
    expect(group("lakewood-area").markets.every((m) => state(m) === "NJ")).toBe(true);
  });

  it("a group link puts all its markets in loc with no empty items", () => {
    expect(groupSearch(group("lakewood-area"))).toEqual({ loc: "lakewood-nj,jackson-nj,toms-river-nj" });
    expect(groupSearch(group("brooklyn")).loc).not.toMatch(/(^,|,,|,$)/);
  });

  it("recognises a group from its markets in any order", () => {
    expect(groupForLocations(["toms-river-nj", "lakewood-nj", "jackson-nj"])?.label).toBe("Lakewood area");
    expect(groupForLocations(["lakewood-nj"])).toBeUndefined();
    expect(groupForLocations(["lakewood-nj", "jackson-nj"])).toBeUndefined();
  });
});

describe("Where? box", () => {
  it("Brooklyn means every Brooklyn neighborhood, a town means one market", () => {
    const brooklyn = AREA_GROUPS.find((g) => g.id === "brooklyn")!;
    expect(searchLocFor("Brooklyn")).toBe(groupSearch(brooklyn).loc);
    expect(searchLocFor("brooklyn, NY")).toBe(groupSearch(brooklyn).loc);
    expect(searchLocFor("Lakewood, NJ")).toBe("lakewood-nj");
    expect(searchLocFor("")).toBeUndefined();
  });
});

describe("popular lists from live counts", () => {
  it("areas: only non-zero, most jobs first, groups summed", () => {
    const areas = popularAreas({ "boro-park-ny": 5, "williamsburg-brooklyn": 4, "monsey-ny": 3, "passaic-nj": 0, "chicago-il": 1 });
    expect(areas.map((a) => [a.label, a.count])).toEqual([["Brooklyn", 9], ["Monsey area", 3], ["Chicago, IL", 1]]);
    expect(areas.some((a) => a.label.startsWith("Passaic"))).toBe(false);
  });

  it("popular chips: busiest job types first, never empty, ambiguous slugs skipped", () => {
    const sub = (slug: string) => ({ id: slug, slug, name: slug.toUpperCase(), keywords: [] });
    const cat = (slug: string, sortOrder: number, subs: string[]) => ({ slug, name: slug, sortOrder, subcategories: subs.map(sub) }) as unknown as Category;
    const list = [cat("money", 1, ["bookkeeper", "accountant", "other"]), cat("mgmt", 2, ["project-manager", "other"])];
    const chips = popularSubcategories({ bookkeeper: 3, accountant: 0, "project-manager": 9, other: 12 }, 6, list);
    expect(chips).toEqual([{ category: "mgmt", sub: "project-manager", name: "PROJECT-MANAGER", count: 9 }, { category: "money", sub: "bookkeeper", name: "BOOKKEEPER", count: 3 }]);
  });

  it("categories: only non-zero, sorted by count", () => {
    const cat = (slug: string, sortOrder: number) => ({ slug, name: slug, sortOrder }) as Category;
    const list = [cat("office", 1), cat("sales", 2), cat("executive", 3), cat("empty", 4)];
    expect(popularCategoriesByCount({ office: 2, sales: 7, executive: 9, empty: 0 }, 12, list).map(({ c }) => c.slug)).toEqual(["executive", "sales", "office"]);
  });
});

describe("homepage featured heading", () => {
  it("says Featured only when every card is a Featured post", () => {
    expect(featuredSectionTitle(6, 6)).toBe("Featured jobs");
    expect(featuredSectionTitle(1, 6)).toBe("Featured and new jobs");
    expect(featuredSectionTitle(0, 6, "Monsey, NY")).toBe("New jobs near Monsey, NY");
  });
});

import { areaForText } from "@/lib/area-groups";
describe("areaForText (homepage Where? box, Aron Dec 13 #4)", () => {
  it("maps a group name to its center with the group label", () => {
    expect(areaForText("Brooklyn")?.label).toBe("Brooklyn");
    expect(areaForText("Monsey area, NY")?.market.slug).toBe("monsey-ny");
  });
  it("maps a town or ZIP to its market", () => {
    expect(areaForText("Lakewood, NJ")?.market.slug).toBe("lakewood-nj");
    expect(areaForText("08701")?.market.slug).toBe("lakewood-nj");
  });
  it("ignores half-typed or unknown text", () => {
    expect(areaForText("L")).toBeUndefined();
    expect(areaForText("Lake")).toBeUndefined();
    expect(areaForText("Timbuktu")).toBeUndefined();
  });
});

import { jobAreaLink, marketsCovered, withWholeMarkets } from "@/lib/area-groups";
import { findMarket } from "@/mocks/markets";
describe("Brooklyn, NY (Aron Dec 13 #1)", () => {
  it("general Brooklyn is its own market; neighborhoods keep theirs", () => {
    expect(findMarket("Brooklyn, NY")?.slug).toBe("brooklyn-ny");
    expect(findMarket("Crown Heights, Brooklyn")?.slug).toBe("brooklyn-ny");
    expect(findMarket("Boro Park, NY")?.slug).toBe("boro-park-ny");
    expect(findMarket("Williamsburg, Brooklyn")?.slug).toBe("williamsburg-brooklyn");
    expect(findMarket("Brookline, MA")?.slug).toBe("brookline-ma");
  });
  it("Brooklyn page covers all of Brooklyn; other pages only themselves", () => {
    expect(marketsCovered("brooklyn-ny")).toContain("boro-park-ny");
    expect(marketsCovered("boro-park-ny")).toEqual(["boro-park-ny"]);
  });
  it("old Brooklyn links get Brooklyn, NY added", () => {
    const old = ["boro-park-ny", "flatbush-ny", "kensington-brooklyn", "marine-park-brooklyn", "seagate-brooklyn", "williamsburg-brooklyn"];
    expect(withWholeMarkets(old)).toContain("brooklyn-ny");
    expect(withWholeMarkets(["boro-park-ny"])).toEqual(["boro-park-ny"]);
  });
  it("job page link names the job's own place", () => {
    expect(jobAreaLink({ city: "Brooklyn", state: "NY", market_slug: "brooklyn-ny" }, "Brooklyn, NY")).toEqual({ label: "Jobs in Brooklyn, NY", kind: "location", slug: "brooklyn-ny" });
    expect(jobAreaLink({ city: "Boro Park", state: "NY", market_slug: "boro-park-ny" }, "Boro Park, NY")).toEqual({ label: "Jobs in Boro Park, NY", kind: "location", slug: "boro-park-ny" });
    expect(jobAreaLink({ city: "Five Towns", state: "NY", market_slug: "cedarhurst-ny" }, "Five Towns, NY")?.label).toBe("Jobs in Five Towns");
    expect(jobAreaLink({ city: "Ramsey", state: "NJ", market_slug: "monsey-ny" }, "Ramsey, NJ")?.label).toBe("Jobs near Ramsey, NJ");
    expect(jobAreaLink({ city: "Remote", state: "NY", market_slug: null }, "Remote, NY")).toBeNull();
  });
});
