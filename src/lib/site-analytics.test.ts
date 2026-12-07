import { describe, expect, it } from "vitest";
import { BOT_UA, deviceFor, isCountedHost, utmSource, visitorIds } from "./site-analytics";

function memoryStore(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size; } };
}

describe("site analytics", () => {
  it("counts only the real site addresses", () => {
    expect(isCountedHost("jobsanytime.net")).toBe(true);
    expect(isCountedHost("staging.jobsanytime.net")).toBe(true);
    expect(isCountedHost("id-preview--x.lovable.app")).toBe(false);
    expect(isCountedHost("localhost")).toBe(false);
  });
  it("keeps one visitor id per browser and a new visit after 30 idle minutes", () => {
    const local = memoryStore(), session = memoryStore();
    const a = visitorIds(1_000, local, session);
    const b = visitorIds(1_000 + 10 * 60_000, local, session);
    const c = visitorIds(1_000 + 10 * 60_000 + 31 * 60_000, local, session);
    expect(b.visitor).toBe(a.visitor);
    expect(b.visit).toBe(a.visit);
    expect(c.visitor).toBe(a.visitor);
    expect(c.visit).not.toBe(a.visit);
  });
  it("reads utm_source and device type", () => {
    expect(utmSource("?utm_source=WhatsApp&x=1")).toBe("WhatsApp");
    expect(utmSource("")).toBeNull();
    expect(deviceFor(390, "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)")).toBe("mobile");
    expect(deviceFor(1440, "Mozilla/5.0 (Windows NT 10.0)")).toBe("desktop");
    expect(deviceFor(820, "Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe("tablet");
  });
  it("skips link-preview bots", () => {
    expect(BOT_UA.test("WhatsApp/2.23.20.0")).toBe(true);
    expect(BOT_UA.test("Googlebot/2.1")).toBe(true);
    expect(BOT_UA.test("Mozilla/5.0 (iPhone)")).toBe(false);
  });
});
