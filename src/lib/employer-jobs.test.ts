import { describe, expect, it } from "vitest";
import { EXPERIENCE, experienceLevelLabel, labelOf, parseLocation, validateJobForm, validateSalary } from "./employer-jobs";

const ok = { title: "Bookkeeper", description: "Keep our books in order for a busy office.", category: "finance", employment: "Full-time", location: "Lakewood, NJ 08701", min: "40000", max: "50000" };

describe("job form rules", () => {
  it("requires both free-post salary fields at review details", () => {
    expect(validateSalary("", "", "free")).toMatchObject({ min: "Enter the minimum salary for a free post.", max: "Enter the maximum salary for a free post." });
  });
  it("rejects a maximum below the minimum", () => expect(validateSalary("50000", "40000", "free").max).toBe("Maximum salary must be at least the minimum"));
  it("requires a description of at least 30 characters", () => {
    expect(validateJobForm({ ...ok, description: "Too short" }).description).toBe("Description must be at least 30 characters");
  });
  it("free posts need a salary range", () => {
    expect(validateJobForm({ ...ok, min: "", max: "" }, "free").salary).toBe("Free posts need a salary range, shown on the listing.");
  });
  it("paid posts may skip salary", () => {
    expect(validateJobForm({ ...ok, min: "", max: "" }, "standard")).toEqual({});
  });
  it("needs a category", () => {
    expect(validateJobForm({ ...ok, category: "" }).category).toBe("Choose a category");
  });
  it("parses city and state from an address", () => {
    expect(parseLocation("120 Main St, Lakewood, NJ 08701")).toEqual({ address: "120 Main St", city: "Lakewood", state: "NJ", zip: "08701" });
  });
});

describe("experience level", () => {
  it("maps the four labels to database values and back", () => {
    expect(EXPERIENCE).toEqual({ "Any level": "any", "Entry level": "entry", "Mid level": "mid", "Senior level": "senior" });
    expect(labelOf(EXPERIENCE, "mid")).toBe("Mid level");
  });
  it("only shows a chip for real levels, never for any/unknown", () => {
    expect(experienceLevelLabel("mid")).toBe("Mid level");
    expect(experienceLevelLabel("any")).toBeNull();
    expect(experienceLevelLabel(null)).toBeNull();
    expect(experienceLevelLabel("bogus")).toBeNull();
  });
});

describe("Aron Dec 5: no $0 minimum, Commission only", () => {
  it("rejects a $0 minimum and accepts commission-only with no numbers, even on a free post", () => {
    expect(validateSalary("0", "400000").min).toMatch(/can't be \$0/);
    expect(validateSalary("", "", "free", true)).toEqual({});
    expect(validateJobForm({ ...ok, min: "", max: "", commission: true }, "free")).toEqual({});
  });
});
