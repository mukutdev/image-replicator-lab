import { describe, expect, it } from "vitest";
import { cachedRelatedJobs } from "./related-jobs";
import type { PublicJob } from "./db/jobs";
describe("cached related cards", () => {
  it("uses only matching category IDs and excludes self, duplicates and samples", () => {
    const row = (id: string, is_demo = false) => ({ id, is_demo, title: `Job ${id}`, slug: id }) as PublicJob;
    const lists = [[row("self"), row("related"), row("other")], [row("related"), row("sample", true), row("second")]];
    expect(cachedRelatedJobs(lists, new Set(["self", "related", "sample", "second"]), "self").map(j => j.id)).toEqual(["related", "second"]);
  });
});