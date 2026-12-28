import { describe, expect, it } from "vitest";
import { emailFromText } from "@/components/employer/PostJobForm";

describe("emailFromText (Aron #11)", () => {
  it("takes the resume address from pasted job text", () => {
    expect(emailFromText("Office Manager, Lakewood. Send resumes to Hiring@ABCcorp.com.")).toBe("hiring@abccorp.com");
  });
  it("skips no-reply addresses", () => {
    expect(emailFromText("noreply@site.com sent this. Apply: jobs@firm.org")).toBe("jobs@firm.org");
  });
  it("returns empty when there is no email", () => {
    expect(emailFromText("Driver needed in Monsey, call 845-555-0100")).toBe("");
  });
});
