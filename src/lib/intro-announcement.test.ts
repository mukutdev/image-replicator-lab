import { describe, expect, it } from "vitest";
import { dismissIntro, introDismissed, introPublicPath, INTRO_DISMISS_MS } from "./intro-announcement";

describe("intro announcement", () => {
  it("shows on public pages including For employers", () => {
    for (const path of ["/", "/jobs", "/jobs/teacher", "/pricing", "/about", "/employers"]) expect(introPublicPath(path)).toBe(true);
  });
  it("never shows in any workspace", () => {
    for (const path of ["/employer", "/employer/jobs/new", "/candidate/profile", "/candidate", "/admin", "/admin/jobs"]) expect(introPublicPath(path)).toBe(false);
  });
  it("dismisses for exactly seven days", () => {
    let value: string | null = null;
    const storage = { getItem: () => value, setItem: (_key: string, next: string) => { value = next; } };
    dismissIntro(storage, 1000);
    expect(value).toBe(String(1000 + INTRO_DISMISS_MS));
    expect(introDismissed(storage, 1000 + INTRO_DISMISS_MS - 1)).toBe(true);
    expect(introDismissed(storage, 1000 + INTRO_DISMISS_MS)).toBe(false);
  });
  it("tolerates blocked storage", () => {
    const storage = { getItem: (): string | null => { throw new Error("Blocked"); }, setItem: () => { throw new Error("Blocked"); } };
    expect(introDismissed(storage, 1000)).toBe(false);
    expect(() => dismissIntro(storage, 1000)).not.toThrow();
  });
  it("ignores invalid stored values", () => {
    for (const value of [null, "garbage", "Infinity", "-1"]) expect(introDismissed({ getItem: () => value, setItem: () => {} }, 1000)).toBe(false);
  });
});
