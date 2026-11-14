import { describe, expect, it } from "vitest";
import { featuredNear, dbJobsNear } from "@/lib/area";
import { NEARBY_RADIUS_MILES } from "@/lib/home-config";
import { jobs } from "@/mocks";
import { markets } from "@/mocks/markets";

const m = (slug: string) => markets.find((x) => x.slug === slug);

describe("featured jobs near an area", () => {
  it("locates card-only jobs using their city and state", () => {
    const list = [{ id: "near", city: "Monsey", state: "NY", is_demo: false, post_type: "featured" }];
    expect(dbJobsNear(list, m("monsey-ny"), 6)[0]?.nationwide).toBe(false);
  });
  it("never adds non-featured far-away jobs as nationwide top-ups", () => {
    const list = [
      { id: "near", market_slug: "lakewood-nj", is_demo: false, post_type: "free" },
      { id: "far-free", market_slug: "seattle-wa", is_demo: false, post_type: "free" },
      { id: "far-standard", market_slug: "seattle-wa", is_demo: false, post_type: "standard" },
      { id: "far-plan", market_slug: "seattle-wa", is_demo: false, post_type: "plan" },
    ];
    expect(dbJobsNear(list, m("lakewood-nj"), 6).map(x => [x.job.id, x.nationwide])).toEqual([["near", false]]);
  });
  it("adds only far-away featured jobs when fewer than 3 are nearby", () => {
    const list = [
      { id: "near", market_slug: "lakewood-nj", post_type: "standard" },
      { id: "far-standard", market_slug: "seattle-wa", post_type: "standard" },
      { id: "far-featured", market_slug: "seattle-wa", post_type: "featured" },
    ];
    expect(dbJobsNear(list, m("lakewood-nj"), 6).map(x => [x.job.id, x.nationwide])).toEqual([["far-featured", true], ["near", false]]);
  });
  it("keeps nearby jobs featured first then newest, without nationwide labels", () => {
    const list = [
      { id: "old-standard", market_slug: "lakewood-nj", post_type: "standard", published_at: "2026-11-10T00:00:00Z" },
      { id: "new-free", market_slug: "lakewood-nj", post_type: "free", published_at: "2026-11-14T00:00:00Z" },
      { id: "old-featured", market_slug: "lakewood-nj", post_type: "featured", published_at: "2026-11-09T00:00:00Z" },
      { id: "new-featured", market_slug: "lakewood-nj", post_type: "featured", published_at: "2026-11-13T00:00:00Z" },
      { id: "far-featured", market_slug: "seattle-wa", post_type: "featured", published_at: "2026-11-14T00:00:00Z" },
    ];
    expect(dbJobsNear(list, m("lakewood-nj"), 6).map(x => [x.job.id, x.nationwide])).toEqual([
      ["new-featured", false], ["old-featured", false], ["new-free", false], ["old-standard", false],
    ]);
  });
  it("keeps an empty result when there are no nearby or featured nationwide jobs", () => {
    expect(dbJobsNear([{ market_slug: "seattle-wa", post_type: "standard" }], m("lakewood-nj"), 6)).toEqual([]);
  });
  it("leaves the no-area selection unchanged", () => {
    const list = [{ id: "free", post_type: "free" }, { id: "featured", post_type: "featured" }];
    expect(dbJobsNear(list, undefined, 6).map(x => [x.job.id, x.nationwide])).toEqual([["featured", false], ["free", false]]);
  });
  it("uses a 30-mile radius", () => expect(NEARBY_RADIUS_MILES).toBe(30));
  it("fills with nationwide jobs when fewer than 3 are nearby", () => {
    const out = featuredNear(jobs, m("seattle-wa"), 6);
    expect(out).toHaveLength(3);
    expect(out.every((x) => x.nationwide)).toBe(true);
  });
  it("never shows more than 6", () => expect(featuredNear(jobs, m("manhattan-ny"), 6).length).toBeLessThanOrEqual(6));
});
