import { describe, expect, it, vi } from "vitest";
import { CODE_RESEND_SECONDS, codeSchema, loginDestination, missingAccount, needsReauthentication, normalizeCode, resendSeconds, signupDestination, signupRoleFromParam } from "./email-code";

describe("email code rules", () => {
  it("requires exactly six digits", () => {
    expect(codeSchema.safeParse("123456").success).toBe(true);
    for (const value of ["12345", "1234567", "12345a"]) expect(codeSchema.safeParse(value).success).toBe(false);
  });
  it("accepts pasted digits only", () => { expect(normalizeCode("12 34-56abc7")).toBe("123456"); });
  it("blocks resend for 60 seconds", () => {
    expect(CODE_RESEND_SECONDS).toBe(60);
    expect(resendSeconds(61000, 1000)).toBe(60);
    expect(resendSeconds(61000, 60999)).toBe(1);
    expect(resendSeconds(61000, 61000)).toBe(0);
  });
  it("identifies missing accounts separately from delivery failures", () => {
    expect(missingAccount({ message: "Signups not allowed for otp" })).toBe(true);
    expect(missingAccount({ code: "user_not_found" })).toBe(true);
    expect(missingAccount({ message: "Email rate limit exceeded" })).toBe(false);
  });
  it("keeps role-specific login redirects and rejects external returns", () => {
    expect(loginDestination(["admin"])).toBe("/admin");
    expect(loginDestination(["employer"])).toBe("/employer");
    expect(loginDestination(["candidate"])).toBe("/candidate");
    expect(loginDestination(["candidate"], "/jobs/test")).toBe("/jobs/test");
    expect(loginDestination(["candidate"], "//external.test")).toBe("/candidate");
    expect(loginDestination([])).toBe("/welcome");
  });
  it("never changes existing database roles during signup", async () => {
    const assign = vi.fn();
    expect(await signupDestination(["employer"], "candidate", assign)).toEqual({ target: "/employer", returning: true });
    expect(assign).not.toHaveBeenCalled();
  });
  it.each(["candidate", "employer"] as const)("assigns new %s role before onboarding", async role => {
    const assign = vi.fn().mockResolvedValue(undefined);
    const result = await signupDestination([], role, assign);
    expect(assign).toHaveBeenCalledExactlyOnceWith(role);
    expect(result).toEqual({ target: role === "employer" ? "/setup-company" : "/candidate", returning: false });
  });
  it("exploring signup creates a job seeker account and lands on /jobs", async () => {
    const assign = vi.fn().mockResolvedValue(undefined);
    const result = await signupDestination([], "exploring", assign);
    expect(assign).toHaveBeenCalledExactlyOnceWith("candidate");
    expect(result).toEqual({ target: "/jobs", returning: false });
  });
  it("recruiter signup creates an employer account and opens company setup as an agency", async () => {
    const assign = vi.fn().mockResolvedValue(undefined);
    const result = await signupDestination([], "recruiter", assign);
    expect(assign).toHaveBeenCalledExactlyOnceWith("employer");
    expect(result).toEqual({ target: "/setup-company", search: { type: "agency" }, returning: false });
  });
  it("?as= preselects job seeker, employer or recruiter and ignores anything else", () => {
    expect(signupRoleFromParam("seeker")).toBe("candidate");
    expect(signupRoleFromParam("employer")).toBe("employer");
    expect(signupRoleFromParam("recruiter")).toBe("recruiter");
    expect(signupRoleFromParam("admin")).toBeUndefined();
    expect(signupRoleFromParam(undefined)).toBeUndefined();
  });
  it("does not navigate when role assignment fails", async () => {
    await expect(signupDestination([], "employer", async () => { throw new Error("denied"); })).rejects.toThrow("denied");
  });
  it("recognizes both reauthentication responses", () => {
    expect(needsReauthentication({ code: "reauthentication_needed" })).toBe(true);
    expect(needsReauthentication({ message: "Reauthentication required" })).toBe(true);
    expect(needsReauthentication({ code: "weak_password" })).toBe(false);
  });
});