import { describe, expect, it } from "vitest";
import { employerSoon, newApplicantCount, postTypeFor } from "./employer-launch";

describe("demo-safe employer launch", () => {
  it.each(["standard", "featured", "credit", "plan"] as const)("%s always maps to a paid draft type", (method) => {
    expect(postTypeFor(method)).not.toBe("free");
  });
  it("counts only applied applicants", () => {
    expect(newApplicantCount([{ status: "applied" }, { status: "reviewed" }, { status: "hired" }, { status: "applied" }])).toBe(2);
    expect(newApplicantCount([])).toBe(0);
  });
  it("keeps real job, applicant, matching, candidate-search, messaging, recruit, clients and billing pages available", () => {
    expect(employerSoon("/employer/recruit")).toBeUndefined();
    expect(employerSoon("/employer/clients")).toBeUndefined();
    expect(employerSoon("/employer/messages")).toBeUndefined();
    expect(employerSoon("/employer/matches")).toBeUndefined();
    expect(employerSoon("/employer/jobs")).toBeUndefined();
    expect(employerSoon("/employer/applicants")).toBeUndefined();
    expect(employerSoon("/employer/candidates")).toBeUndefined();
    expect(employerSoon("/employer/billing")).toBeUndefined();
  });
});