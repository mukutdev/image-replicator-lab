import { describe, expect, it } from "vitest";
import { emptyContent, emptyJob, emptySchool } from "./resume-builder";
import { resumeStrength } from "./resume-strength";

describe("resume strength", () => {
  it("starts at zero and prioritizes the 25-point work history improvement", () => {
    const r = resumeStrength(emptyContent());
    expect(r.score).toBe(0);
    expect(r.label).toBe("Needs work");
    expect(r.next?.section).toBe("resume-experience");
  });
  const complete = () => ({
    ...emptyContent(),
    name: "Name",
    email: "mail",
    phone: "123",
    headline: "Bookkeeper",
    summary: "I manage accounts. I work accurately.",
    experience: [0, 1].map(() => ({
      ...emptyJob(),
      title: "Bookkeeper",
      company: "Company",
      bullets: ["Managed 12 accounts", "Saved 20 hours"],
    })),
    education: [{ ...emptySchool(), school: "School" }],
    skills: ["a", "b", "c", "d", "e", "f"],
    languages: ["English"],
    certifications: ["Certificate"],
  });
  it("awards each exact requested weight", () => {
    const r = resumeStrength(complete());
    expect(r.rules.map((x) => x.points)).toEqual([10, 10, 15, 25, 10, 10, 10, 10]);
    expect(r.score).toBe(100);
    expect(r.label).toBe("Strong");
    expect(r.next).toBeUndefined();
  });
  it("requires all three contact fields for the 10 points", () => {
    expect(resumeStrength({ ...emptyContent(), name: "Name", email: "Email" }).rules[0]?.done).toBe(
      false,
    );
    expect(
      resumeStrength({ ...emptyContent(), name: "Name", email: "Email", phone: "Phone" }).score,
    ).toBe(10);
  });
  it("requires two or three summary sentences", () => {
    for (const [summary, expected] of [
      ["One sentence.", false],
      ["One. Two.", true],
      ["One. Two. Three.", true],
      ["One. Two. Three. Four.", false],
    ] as const)
      expect(resumeStrength({ ...emptyContent(), summary }).rules[2]?.done).toBe(expected);
  });
  it("requires two jobs with two nonempty bullets each, or one job with three bullets", () => {
    const c = complete();
    c.experience[1] = { ...emptyJob(), bullets: ["One", ""] };
    expect(resumeStrength(c).rules[3]?.done).toBe(false);
    c.experience = [
      { ...emptyJob(), title: "Billing Manager", company: "Co", bullets: ["One", "Two", "Three"] },
    ];
    expect(resumeStrength(c).rules[3]?.done).toBe(true);
  });
  it("does not require certifications", () => {
    expect(resumeStrength({ ...complete(), certifications: [] }).score).toBe(100);
  });
  it("lists missing items, biggest first", () => {
    const r = resumeStrength(emptyContent());
    expect(r.missing[0]?.points).toBe(25);
    expect(r.missing.length).toBe(r.rules.filter((x) => !x.done).length);
  });
  it("requires three numerical bullets", () => {
    const c = complete();
    c.experience = [{ ...emptyJob(), bullets: ["10 accounts", "20 hours", "No number"] }];
    expect(resumeStrength(c).rules[4]?.done).toBe(false);
  });
  it("requires education and six skills", () => {
    const c = complete();
    c.education = [];
    c.skills = ["1", "2", "3", "4", "5"];
    expect(resumeStrength(c).score).toBe(70);
    expect(resumeStrength(c).label).toBe("Good");
  });
  it("deducts ten for a bullet over 300 or an empty section", () => {
    const c = complete();
    c.experience[0]?.bullets.push("x".repeat(301));
    expect(resumeStrength(c).score).toBe(90);
    expect(resumeStrength({ ...complete(), languages: [] }).score).toBe(90);
  });
  it("uses the exact label boundaries", () => {
    const c = complete();
    c.summary = "One.";
    c.experience = [];
    expect(resumeStrength(c).score).toBe(40);
    expect(resumeStrength(c).label).toBe("Needs work");
    c.headline = "";
    c.summary = "One. Two.";
    expect(resumeStrength(c).score).toBe(45);
    expect(resumeStrength({ ...complete(), skills: [], education: [] }).label).toBe("Good");
  });
});
