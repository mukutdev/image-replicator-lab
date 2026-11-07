import { describe, expect, it } from "vitest";
import { charState, isMonthValue, emptyContent, formatRange, moveItem, startMode } from "./resume-builder";

describe("resume builder", () => {
  it("shows the two choices for a new empty resume", () => expect(startMode({ saved: false, content: emptyContent(), from_upload: false })).toBe("choose"));
  it("opens the editor with uploaded content", () => expect(startMode({ saved: false, content: { ...emptyContent(), summary: "x" }, from_upload: true })).toBe("upload"));
  it("opens the editor when saved", () => expect(startMode({ saved: true, content: emptyContent(), from_upload: false })).toBe("editor"));
  it("formats dates with Present", () => expect(formatRange("2021-01", "", true)).toBe("Jan 2021 – Present"));
  it("formats year-only ranges", () => expect(formatRange("2018", "2020-06", false)).toBe("2018 – Jun 2020"));
  it("turns amber near the bullet limit", () => { expect(charState(270, 300)).toBe("near"); expect(charState(100, 300)).toBe("ok"); expect(charState(301, 300)).toBe("over"); });
  it("reorders jobs", () => expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]));
  it("keeps year-only dates as text", () => { expect(isMonthValue("2021")).toBe(false); expect(isMonthValue("2019 (expected)")).toBe(false); expect(isMonthValue("2021-03")).toBe(true); expect(isMonthValue("")).toBe(true); });
});

describe("resume look settings", () => {
  it("keeps template and accent, falls back when missing or unknown", async () => {
    const { contentSchema } = await import("./resume-builder");
    expect(contentSchema.parse({ template: "modern", accent: "teal" })).toMatchObject({ template: "modern", accent: "teal" });
    expect(contentSchema.parse({ template: "fancy" })).toMatchObject({ template: "classic", accent: "blue" });
  });
});
