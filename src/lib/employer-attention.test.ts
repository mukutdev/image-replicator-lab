import { describe, expect, it } from "vitest";
import { expiringJob } from "./employer-attention";
import { applicantName } from "./applicant-name";

describe("employer presentation rules", () => {
  it("uses Applicant for a missing name and obsolete placeholder names", () => {
    for (const name of [null, "", "Name not added", "Job seeker", "candidate", "a@example.test"]) expect(applicantName(name)).toBe("Applicant");
    expect(applicantName(" Sarah K. ")).toBe("Sarah K.");
  });
  it("includes active jobs expiring exactly five days from now", () => {
    const now = Date.parse("2026-11-06T12:00:00Z");
    expect(expiringJob([{ id: "five", status: "active", expires_at: "2026-11-11T12:00:00Z" }], now)?.id).toBe("five");
    expect(expiringJob([{ id: "later", status: "active", expires_at: "2026-11-11T12:00:01Z" }], now)).toBeUndefined();
  });
  it("does not flag closed or already expired jobs", () => {
    const now = Date.parse("2026-11-06T12:00:00Z");
    expect(expiringJob([{ id: "closed", status: "closed", expires_at: "2026-11-10T12:00:00Z" }, { id: "expired", status: "active", expires_at: "2026-11-06T12:00:00Z" }], now)).toBeUndefined();
  });
});