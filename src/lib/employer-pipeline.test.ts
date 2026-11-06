import { describe, expect, it } from "vitest";
import { EMPLOYER_STATUS_LABEL, NEXT_STEP, statusConfirmCopy } from "./employer-jobs";

describe("employer pipeline", () => {
  it("uses the agreed stage names", () => {
    expect(EMPLOYER_STATUS_LABEL).toEqual({ applied: "New", reviewed: "Shortlisted", interview: "Interview", hired: "Hired", not_a_fit: "Not a fit" });
  });
  it("suggests the next step per stage", () => {
    expect(NEXT_STEP.applied?.label).toBe("Shortlist");
    expect(NEXT_STEP.reviewed?.label).toBe("Invite to interview");
    expect(NEXT_STEP.interview?.label).toBe("Mark hired");
    expect(NEXT_STEP.hired).toBeUndefined();
  });
  it("confirms only Hired and Interview", () => {
    expect(statusConfirmCopy("hired", "Dina")?.body).toBe("This tells Dina they got the job and sends them an email.");
    expect(statusConfirmCopy("interview", "Dina")?.body).toBe("Dina gets an email that you want to interview them.");
    expect(statusConfirmCopy("reviewed", "Dina")).toBeNull();
  });
});
