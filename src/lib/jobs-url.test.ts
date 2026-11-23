import { describe, expect, it } from "vitest";
import { emptyFilters } from "@/lib/job-filters";
import { cleanList, filtersFromSearch, hasActiveSearch, mergeFilters, popularSearch } from "@/lib/jobs-url";

describe("/jobs URL state", () => {
  it("keeps the keyword and other params when a filter changes", () => {
    const next = mergeFilters({ q: "bookkeeper", loc: "boro-park-ny", page: 3 }, { ...emptyFilters, locations: ["boro-park-ny"], workModes: ["remote"] });
    expect(next).toEqual({ q: "bookkeeper", loc: "boro-park-ny", mode: "remote" });
  });

  it("never writes a leading comma or empty location to the URL", () => {
    const f = filtersFromSearch({ loc: ",boro-park-ny" });
    expect(f.locations).toEqual(["boro-park-ny"]);
    expect(mergeFilters({}, { ...emptyFilters, locations: ["", "boro-park-ny"] }).loc).toBe("boro-park-ny");
    expect(cleanList(["", " ", "a", "a"])).toEqual(["a"]);
    expect(mergeFilters({ loc: "x" }, emptyFilters)).toEqual({});
  });

  it("treats the email link's market= as the location and drops it on change", () => {
    expect(filtersFromSearch({ market: "lakewood-nj" }).locations).toEqual(["lakewood-nj"]);
    expect(mergeFilters({ market: "lakewood-nj" }, { ...emptyFilters, locations: ["lakewood-nj"] })).toEqual({ loc: "lakewood-nj" });
  });

  it("Remote quick link is the work-arrangement filter, not a keyword", () => {
    expect(popularSearch("Remote")).toEqual({ mode: "remote" });
    expect(popularSearch("Bookkeeper")).toEqual({ q: "Bookkeeper" });
  });

  it("knows when counts would be misleading (keyword or filter active)", () => {
    expect(hasActiveSearch("", emptyFilters)).toBe(false);
    expect(hasActiveSearch("driver", emptyFilters)).toBe(true);
    expect(hasActiveSearch("", { ...emptyFilters, workModes: ["remote"] })).toBe(true);
  });
});
