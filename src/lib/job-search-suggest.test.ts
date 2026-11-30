import { describe, expect, it } from "vitest";
import { canSuggest, highlightTitle, jobSuggestQuery, suggestionRows, suggestionSearch, SUGGEST_DEBOUNCE_MS, SUGGEST_STALE_MS } from "./job-search-suggest";

describe("job search suggestions", () => {
  it("requires two non-whitespace characters", () => { expect(canSuggest(" a ")).toBe(false); expect(canSuggest(" ab ")).toBe(true); });
  it("debounces 200ms", () => { expect(SUGGEST_DEBOUNCE_MS).toBe(200); });
  it("caches the query for 60 seconds with previous data", () => {
    const query = jobSuggestQuery("nurse");
    expect(query.queryKey).toEqual(["job-suggest", "nurse"]);
    expect(query.staleTime).toBe(60_000); expect(SUGGEST_STALE_MS).toBe(60_000);
    expect(typeof query.placeholderData).toBe("function");
  });
  it("limits titles to six", () => { expect(suggestionRows({ titles: Array.from({ length: 8 }, (_, i) => ({ title: `Title ${i}`, count: i, related: false })), categories: [] }).titles).toHaveLength(6); });
  it("limits categories to four", () => { expect(suggestionRows({ titles: [], categories: Array.from({ length: 7 }, (_, i) => ({ category_slug: `${i}`, subcategory_slug: null, parent: null, name: `${i}`, count: i })) }).categories).toHaveLength(4); });
  it("searches a title without losing location or existing filters", () => {
    expect(suggestionSearch({ loc: "lakewood-nj", mode: "remote", page: 3 }, { kind: "title", text: "Bookkeeper" })).toEqual({ q: "Bookkeeper", loc: "lakewood-nj", mode: "remote" });
  });
  it("category clears keyword and page but keeps location", () => {
    expect(suggestionSearch({ q: "nurse", loc: "lakewood-nj", page: 2 }, { kind: "category", category: { category_slug: "healthcare", subcategory_slug: "nursing", name: "Nursing", parent: "Healthcare", count: 3 } })).toEqual({ category: "healthcare", sub: "nursing", loc: "lakewood-nj" });
  });
  it("parent category removes an old subcategory", () => {
    expect(suggestionSearch({ q: "office", sub: "old", market: "lakewood-nj" }, { kind: "category", category: { category_slug: "office", subcategory_slug: null, name: "Office", parent: null, count: 1 } })).toEqual({ category: "office", market: "lakewood-nj" });
  });
  it("highlights literal matches case-insensitively without HTML", () => {
    expect(highlightTitle("Nurse / nurse", "NUR")).toEqual([{ text: "Nur", match: true }, { text: "se / ", match: false }, { text: "nur", match: true }, { text: "se", match: false }]);
    expect(highlightTitle("C++", "++")).toEqual([{ text: "C", match: false }, { text: "++", match: true }]);
  });
});