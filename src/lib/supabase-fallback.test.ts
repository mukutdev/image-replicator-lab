import { describe, expect, it } from "vitest";
import { proxiedUrl, shouldRetry, SUPABASE_ORIGIN } from "./supabase-fallback";

describe("supabase network fallback", () => {
  it("maps only database API paths to /sb/", () => {
    expect(proxiedUrl(`${SUPABASE_ORIGIN}/rest/v1/rpc/employer_plan`, "https://jobsanytime.net")).toBe("https://jobsanytime.net/sb/rest/v1/rpc/employer_plan");
    expect(proxiedUrl(`${SUPABASE_ORIGIN}/auth/v1/token?grant_type=refresh_token`)).toBe("/sb/auth/v1/token?grant_type=refresh_token");
    expect(proxiedUrl(`${SUPABASE_ORIGIN}/realtime/v1/websocket`)).toBeNull();
    expect(proxiedUrl("https://us.i.posthog.com/e/")).toBeNull();
  });
  it("retries reads always, writes only when blocked fast, never aborted or non-network errors", () => {
    expect(shouldRetry(new TypeError("Failed to fetch"), "GET", 9000, false)).toBe(true);
    expect(shouldRetry(new TypeError("Load failed"), "POST", 300, false)).toBe(true);
    expect(shouldRetry(new TypeError("Load failed"), "POST", 9000, false)).toBe(false);
    expect(shouldRetry(new TypeError("Failed to fetch"), "GET", 10, true)).toBe(false);
    expect(shouldRetry(new Error("boom"), "GET", 10, false)).toBe(false);
  });
});
