import { describe, expect, it } from "vitest";
import { friendlyAuthError } from "@/lib/auth";
import { PASSWORD_RULE, passwordError } from "@/lib/password";

describe("password rule", () => {
  it("states the rule as shown under the field", () => {
    expect(PASSWORD_RULE).toBe("At least 8 characters, with letters and numbers");
  });
  it("accepts a password with letters and numbers", () => {
    expect(passwordError("lakewood2026")).toBeUndefined();
  });
  it("rejects a password shorter than 8", () => {
    expect(passwordError("ab1")).toBe("Use at least 8 characters with letters and numbers.");
  });
  it("rejects letters only", () => {
    expect(passwordError("monseyaveg")).toBe("Use at least 8 characters with letters and numbers.");
  });
  it("rejects numbers only", () => {
    expect(passwordError("123456789")).toBe("Use at least 8 characters with letters and numbers.");
  });
  it("rejects an empty password", () => {
    expect(passwordError("")).toBe("Use at least 8 characters with letters and numbers.");
  });
  it("rejects more than 72 characters", () => {
    expect(passwordError(`a1${"x".repeat(80)}`)).toBe("Use at least 8 characters with letters and numbers.");
  });
  it("maps Supabase's weak_password to the same wording", () => {
    expect(friendlyAuthError({ code: "weak_password", message: "Password should be at least 8 characters" }))
      .toBe("Use at least 8 characters with letters and numbers.");
  });
});
