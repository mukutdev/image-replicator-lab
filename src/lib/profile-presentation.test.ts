import { describe, expect, it } from "vitest";
import { profileSkills, profileDegree, profileDates } from "./profile-presentation";
describe("profile presentation preserves recorded details", () => {
  it("shows at most 12 real skills with the exact remainder", () => { const skills = Array.from({ length: 15 }, (_, i) => `Skill ${i + 1}`); expect(profileSkills(skills)).toEqual({ shown: skills.slice(0, 12), more: 3 }); });
  it("does not invent skills or degree for missing data", () => { expect(profileSkills()).toEqual({ shown: [], more: 0 }); expect(profileDegree()).toBeNull(); });
  it("retains the recorded degree order without guessing higher qualifications", () => expect(profileDegree([{ school: "School" }, { degree: "Recorded training" }])).toBe("Recorded training"));
  it("does not infer present employment when no end date is supplied", () => expect(profileDates("2020", null)).toBe("2020"));
});
