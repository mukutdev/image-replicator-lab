import { describe, expect, it } from "vitest";
import { groupByAudience, parseKeywords, slugify, type HelpArticle } from "./help-articles";

const art = (slug: string, audience: HelpArticle["audience"], published = true): HelpArticle =>
  ({ id: slug, slug, audience, title: slug, summary: "", body: "x", keywords: [], published, sort_order: 0, updated_at: "2026-12-10" });

describe("help articles (E45)", () => {
  it("makes web addresses from titles", () => {
    expect(slugify("How do I apply for a job?")).toBe("how-do-i-apply-for-a-job");
    expect(slugify("  Crelate / Recruiterflow (ATS)  ")).toBe("crelate-recruiterflow-ats");
  });
  it("cleans search words", () => {
    expect(parseKeywords("Apply, application,, apply , Send Resume")).toEqual(["apply", "application", "send resume"]);
  });
  it("groups published articles: job seekers, employers, everyone", () => {
    const g = groupByAudience([art("a", "all"), art("b", "employer"), art("c", "candidate"), art("d", "candidate", false)]);
    expect(g.map((x) => [x.id, x.items.map((i) => i.slug)])).toEqual([["candidate", ["c"]], ["employer", ["b"]], ["all", ["a"]]]);
  });
});
