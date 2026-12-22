import { describe, expect, it } from "vitest";
import { readLoginPref, shouldNudgePassword, snoozeUntil } from "./password-nudge";

describe("password nudge", () => {
  const now = 1_800_000_000_000;
  it("shows for email-code users without a password", () => {
    expect(shouldNudgePassword({}, { provider: "email", providers: ["email"] }, null, now)).toBe(
      true,
    );
  });
  it("hides once a password is set, for Google users, and while snoozed", () => {
    expect(shouldNudgePassword({ password_set: true }, { provider: "email" }, null, now)).toBe(
      false,
    );
    expect(
      shouldNudgePassword({}, { provider: "email", providers: ["email", "google"] }, null, now),
    ).toBe(false);
    expect(shouldNudgePassword({}, { provider: "email" }, snoozeUntil(now), now + 1000)).toBe(
      false,
    );
    expect(shouldNudgePassword({}, { provider: "email" }, snoozeUntil(now), now + 31 * 864e5)).toBe(
      true,
    );
  });
  it("reads only a valid login preference", () => {
    expect(readLoginPref(JSON.stringify({ method: "password", email: "a@b.co" }))).toEqual({
      method: "password",
      email: "a@b.co",
    });
    expect(readLoginPref("{bad")).toBeNull();
    expect(readLoginPref(JSON.stringify({ method: "pin", email: "a@b.co" }))).toBeNull();
  });
});
