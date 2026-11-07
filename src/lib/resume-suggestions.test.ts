import { describe, expect, it } from "vitest";
import { emptyContent, emptyJob } from "./resume-builder";
import { applyPart, chipDiff, suggestionParts, summaryLine, tipTarget, wordDiff } from "./resume-suggestions";

const base = () => ({ ...emptyContent(), headline: "Bookkeeper", summary: "I do books.", skills: ["Excel"], experience: [{ ...emptyJob(), title: "Bookkeeper & Office Manager", company: "Midwood Realty", bullets: ["Did payroll"] }] });

describe("resume suggestions", () => {
  it("counts improved and unchanged sections", () => {
    const b = base();
    const a = { ...b, summary: "I keep accurate books.", skills: ["Excel", "QuickBooks"] };
    const parts = suggestionParts(b, a, "all");
    expect(summaryLine(parts)).toBe("2 sections improved · 3 unchanged");
    expect(parts.find((p) => p.key === "job:0")?.label).toBe("Bookkeeper & Office Manager · Midwood Realty");
  });
  it("accepting one part leaves the others untouched", () => {
    const b = base();
    const a = { ...b, summary: "New", headline: "New head" };
    const r = applyPart(b, a, "summary");
    expect(r.summary).toBe("New");
    expect(r.headline).toBe("Bookkeeper");
  });
  it("diffs words and chips", () => {
    expect(wordDiff("did payroll", "ran payroll").filter((p) => p.added).map((p) => p.value)).toEqual(["ran"]);
    expect(chipDiff(["Excel", "Typing"], ["excel", "QuickBooks"])).toEqual({ kept: ["excel"], added: ["QuickBooks"], removed: ["Typing"] });
  });
  it("matches tips to sections", () => {
    expect(tipTarget("Add numbers to your Midwood Realty work", base())).toBe("resume-job-0");
    expect(tipTarget("Add more skills", base())).toBe("resume-skills");
    expect(tipTarget("Looks good", base())).toBeNull();
  });
});
