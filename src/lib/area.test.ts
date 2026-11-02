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
  it("puts real nationwide top-ups before nearby sample jobs without removing the location filter", () => {
    const list = [
      { id: "sample", market_slug: "lakewood", is_demo: true, post_type: "free" },
      { id: "real", market_slug: "seattle-wa", is_demo: false, post_type: "free" },
    ];
    expect(dbJobsNear(list, m("lakewood"), 6).map(x => x.job.id)).toEqual(["real", "sample"]);
  });
  it("uses a 30-mile radius", () => expect(NEARBY_RADIUS_MILES).toBe(30));
  it("fills with nationwide jobs when fewer than 3 are nearby", () => {
    const out = featuredNear(jobs, m("seattle-wa"), 6);
    expect(out).toHaveLength(3);
    expect(out.every((x) => x.nationwide)).toBe(true);
  });
  it("never shows more than 6", () => expect(featuredNear(jobs, m("manhattan-ny"), 6).length).toBeLessThanOrEqual(6));
});
