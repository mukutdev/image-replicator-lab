import { describe, expect, it } from "vitest";
import { applicantInitials, avatarTone, AVATAR_TONES } from "./ApplicantAvatar";

describe("applicant avatars", () => {
  it("uses initials from the real name", () => {
    expect(applicantInitials("sarah klein")).toBe("SK");
  });
  it("falls back to the person icon when the name is missing", () => {
    expect(applicantInitials(null)).toBeNull();
  });
  it("keeps one stable tone per id", () => {
    expect(avatarTone("abc")).toBe(avatarTone("abc"));
    expect(AVATAR_TONES).toContain(avatarTone("abc"));
  });
});
