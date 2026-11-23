import { describe, expect, it } from "vitest";
import { alertEmailError } from "@/components/jobsanytime/JobAlertBox";

describe("job alert email check", () => {
  it("shows inline messages instead of browser tooltips", () => {
    expect(alertEmailError("")).toBe("Enter your email");
    expect(alertEmailError("abc")).toBe("That doesn't look like a valid email");
    expect(alertEmailError("sam@example.org")).toBeNull();
  });
});
