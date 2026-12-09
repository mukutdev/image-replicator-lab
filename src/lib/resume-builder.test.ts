import { describe, expect, it } from "vitest";
import { accentHex, charState, contentSchema, isMonthValue, monthValueToTyped, typedMonthToValue, emptyContent, formatRange, moveItem, pdfPageStatus, previewDesignKey, startMode } from "./resume-builder";

describe("resume builder", () => {
  it("shows the two choices for a new empty resume", () => expect(startMode({ saved: false, content: emptyContent(), from_upload: false })).toBe("choose"));
  it("opens the editor with uploaded content", () => expect(startMode({ saved: false, content: { ...emptyContent(), summary: "x" }, from_upload: true })).toBe("upload"));
  it("opens the editor when saved", () => expect(startMode({ saved: true, content: emptyContent(), from_upload: false })).toBe("editor"));
  it("formats dates with Present", () => expect(formatRange("2021-01", "", true)).toBe("Jan 2021 – Present"));
  it("formats year-only ranges", () => expect(formatRange("2018", "2020-06", false)).toBe("2018 – Jun 2020"));
  it("turns amber near the bullet limit", () => { expect(charState(270, 300)).toBe("near"); expect(charState(100, 300)).toBe("ok"); expect(charState(301, 300)).toBe("over"); });
  it("reorders jobs", () => expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]));
  it("reads typed month/year and shows stored months as MM/YYYY", () => {
    expect(typedMonthToValue("03/2021")).toBe("2021-03");
    expect(typedMonthToValue("3-2021")).toBe("2021-03");
    expect(typedMonthToValue(" 12 2019 ")).toBe("2019-12");
    expect(typedMonthToValue("13/2021")).toBe("13/2021");
    expect(typedMonthToValue("2021")).toBe("2021");
    expect(monthValueToTyped("2021-03")).toBe("03/2021");
    expect(monthValueToTyped("Summer 2019")).toBe("Summer 2019");
  });
  it("keeps year-only dates as text", () => { expect(isMonthValue("2021")).toBe(false); expect(isMonthValue("2019 (expected)")).toBe(false); expect(isMonthValue("2021-03")).toBe(true); expect(isMonthValue("")).toBe(true); });
});

describe("resume look settings", () => {
  it("preserves custom hex colours on save parsing", () => {
    expect(contentSchema.parse({ accent: "#FDE68A" }).accent).toBe("#FDE68A");
    expect(contentSchema.parse({ accent: "#bad" }).accent).toBe("blue");
  });
  it("preserves all six fonts and null template default", () => {
    for (const font of ["helvetica", "times", "inter", "lato", "merriweather", "source-serif", null]) expect(contentSchema.parse({ font }).font).toBe(font);
    expect(contentSchema.parse({ font: "unknown" }).font).toBeNull();
    expect(emptyContent().font).toBeNull();
  });
  it("defaults fit on and preserves fit off", () => {
    expect(emptyContent().fit_one_page).toBe(true);
    expect(contentSchema.parse({}).fit_one_page).toBe(true);
    expect(contentSchema.parse({ fit_one_page: false }).fit_one_page).toBe(false);
  });
  it("keeps all six named accents at their exact colour", () => {
    for (const [name, hex] of Object.entries({ blue: "#1D4ED8", teal: "#0F766E", green: "#15803D", navy: "#1E3A8A", burgundy: "#9F1239", charcoal: "#334155" })) expect(accentHex(name)).toEqual({ hex, darkened: false });
  });
  it("darkens the requested light custom colour until white contrast reaches 3", () => {
    const { hex, darkened } = accentHex("#FDE68A");
    expect(hex).toBe("#968752"); expect(darkened).toBe(true);
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    expect(1.05 / (r * .2126 + g * .7152 + b * .0722 + .05)).toBeGreaterThanOrEqual(3);
  });
  it("distinguishes design changes from ordinary text edits", () => {
    const c = emptyContent();
    expect(previewDesignKey({ ...c, name: "Name" })).toBe(previewDesignKey(c));
    for (const next of [{ ...c, template: "modern" as const }, { ...c, font: "merriweather" as const }, { ...c, accent: "#FDE68A" }, { ...c, fit_one_page: false }]) expect(previewDesignKey(next)).not.toBe(previewDesignKey(c));
  });
  it("describes real page and shrink values", () => {
    expect(pdfPageStatus(1, 1, true)).toBe("1 page");
    expect(pdfPageStatus(1, .88, true)).toBe("Fits on 1 page · text at 88%");
    expect(pdfPageStatus(2, 1, true)).toBe("2 pages · Too long for one page. Shorten a few lines, or turn off Fit on one page.");
    expect(pdfPageStatus(2, 1, false)).toBe("2 pages");
  });
  it("keeps template and accent, falls back when missing or unknown", async () => {
    const { contentSchema } = await import("./resume-builder");
    expect(contentSchema.parse({ template: "modern", accent: "teal" })).toMatchObject({ template: "modern", accent: "teal" });
    expect(contentSchema.parse({ template: "fancy" })).toMatchObject({ template: "classic", accent: "blue" });
  });
});

describe("toggleTone (Dec 6)", () => {
  it("adds and removes voices, max 3", async () => {
    const { toggleTone } = await import("./resume-builder");
    expect(toggleTone(undefined, "warm")).toEqual(["warm"]);
    expect(toggleTone(["warm"], "warm")).toEqual([]);
    expect(toggleTone(["warm", "confident", "technical"], "results")).toEqual(["warm", "confident", "technical"]);
  });
});
