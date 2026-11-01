import { describe, expect, it } from "vitest";
import { buildAlertLabel } from "./alerts";
import { categoryBySlug, subBySlug } from "@/config/categories";
import { markets } from "@/mocks/markets";

const cat = categoryBySlug("real-estate-property-management");
const market = markets.find((m) => m.slug === "monsey-ny");

describe("buildAlertLabel", () => {
  it("combines category and market names from config", () => {
    if (!cat || !market) throw new Error("fixture slugs missing from config");
    expect(buildAlertLabel({ categorySlug: cat.slug, marketSlug: market.slug })).toBe(`${cat.name} jobs in ${market.name}`);
  });

  it("uses the subcategory name when present", () => {
    if (!cat) throw new Error("fixture slug missing");
    const sub = cat.subcategories[0];
    if (!sub) throw new Error("fixture category has no subcategories");
    expect(buildAlertLabel({ categorySlug: cat.slug, subcategorySlug: sub.slug, marketSlug: market!.slug }))
      .toBe(`${subBySlug(cat.slug, sub.slug)!.name} jobs in ${market!.name}`);
  });

  it("handles category-only, market-only and empty targets", () => {
    expect(buildAlertLabel({ categorySlug: cat!.slug })).toBe(`${cat!.name} jobs`);
    expect(buildAlertLabel({ marketSlug: market!.slug })).toBe(`Jobs in ${market!.name}`);
    expect(buildAlertLabel({})).toBe("All new jobs");
  });

  it("strips characters the backend label cleaner rejects", () => {
    const label = buildAlertLabel({ categorySlug: cat!.slug, marketSlug: market!.slug });
    expect(label).toMatch(/^[A-Za-z0-9 &,()'\-]+$/);
  });

  it("falls back to the raw slug text removed when config has no match", () => {
    expect(buildAlertLabel({ categorySlug: "no-such-category" })).toBe("All new jobs");
  });
});
