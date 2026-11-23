import { describe, expect, it } from "vitest";
import { cachedRelatedJobs } from "./related-jobs";
import type { PublicJob } from "./db/jobs";
describe("cached related cards", () => {
  it("uses only matching category IDs and excludes self, duplicates and samples", () => {
    const row = (id: string, is_demo = false) => ({ id, is_demo, title: `Job ${id}`, slug: id, company: { name: "Acme" } }) as PublicJob;
    const lists = [[row("self"), row("related"), row("other")], [row("related"), row("sample", true), row("second")]];
    expect(cachedRelatedJobs(lists, new Set(["self", "related", "sample", "second"]), "self").map(j => j.id)).toEqual(["related", "second"]);
  });
  it("hides cards with no employer or link (never an empty \"?\" card)", () => {
    const rows = [
      { id: "ok", title: "Cook", slug: "cook", employer_label: "Private employer", company: null },
      { id: "no-employer", title: "Cook", slug: "cook-2", company: null },
      { id: "no-slug", title: "Cook", slug: " ", company: { name: "Acme" } },
    ] as unknown as PublicJob[];
    expect(cachedRelatedJobs([rows], new Set(["ok", "no-employer", "no-slug"]), "z").map(j => j.id)).toEqual(["ok"]);
  });
});
