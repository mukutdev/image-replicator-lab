import { describe, expect, it } from "vitest";
import { categories, popularCategories, professionalTitle, searchCategories, suggestCategories } from "./categories";
import { jobs } from "@/mocks";

describe("job categories", () => {
  it("has 31 categories with at most 12 popular", () => {
    expect(categories).toHaveLength(31);
    expect(popularCategories().length).toBeLessThanOrEqual(12);
  });
  it("every subcategory has 3-6 keywords", () => {
    for (const c of categories) for (const s of c.subcategories) expect(s.keywords.length).toBeGreaterThanOrEqual(3), expect(s.keywords.length).toBeLessThanOrEqual(6);
  });
  it("typing showroom finds Retail & Showroom Sales › Showroom Sales", () => {
    expect(searchCategories("showroom").some((h) => h.sub?.slug === "showroom-sales")).toBe(true);
  });
  it("suggests Showroom Sales for a showroom job", () => {
    expect(suggestCategories("Showroom Sales Associate", "furniture showroom")[0]?.sub?.slug).toBe("showroom-sales");
  });
  it("turns gendered titles neutral", () => {
    expect(professionalTitle("Showroom Sales lady")).toBe("Showroom Sales Associate");
  });
  it("every mock job maps to a real category and subcategory", () => {
    for (const j of jobs) {
      const c = categories.find((x) => x.slug === j.category);
      expect(c?.subcategories.some((s) => s.slug === j.subcategory)).toBe(true);
    }
  });
});

describe("category display names", () => {
  it("falls back to a tidy title-cased name for unknown slugs", async () => {
    const { categoryName, categoryLabel } = await import("./categories");
    expect(categoryName("home-care_aide")).toBe("Home Care Aide");
    expect(categoryLabel("unknown-field", "night-shift")).toBe("Unknown Field › Night Shift");
  });
});
