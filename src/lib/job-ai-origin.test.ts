import { describe, expect, it } from "vitest";
import { jobAiOrigin } from "./job-ai-origin";
describe("job description AI provenance", () => {
  it("keeps manual posts false", () => expect(jobAiOrigin("manual")).toBe(false));
  it("marks successful generation", () => expect(jobAiOrigin("generate")).toBe(true));
  it("marks every successful description rewrite", () => expect(jobAiOrigin("rewrite")).toBe(true));
  it("does not mark a manual copied job", () => expect(jobAiOrigin("copy", false)).toBe(false));
  it("preserves AI origin on copied jobs", () => expect(jobAiOrigin("copy", true)).toBe(true));
});