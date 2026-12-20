import { describe, expect, it } from "vitest";
import { BOT_UA, deviceFor, isCountedHost, isPublicPath, safeUrl, scrubEvent, utmSource, visitorIds, trackProps, TRACK_EVENTS } from "./site-analytics";

function memoryStore(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size; } };
}

describe("site analytics", () => {
  it("counts only the real site addresses", () => {
    expect(isCountedHost("www.jobsanytime.net")).toBe(true);
    expect(isCountedHost("staging.jobsanytime.net")).toBe(false);
    expect(isCountedHost("jobsanytime.net")).toBe(true);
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
  it("PostHog privacy: public pages vs masked pages", () => {
    expect(isPublicPath("/")).toBe(true);
    expect(isPublicPath("/jobs/bookkeeper-abc123")).toBe(true);
    expect(isPublicPath("/resume-builder")).toBe(true);
    expect(isPublicPath("/candidate/resume")).toBe(false);
    expect(isPublicPath("/employer/applicants")).toBe(false);
    expect(isPublicPath("/welcome")).toBe(false);
  });
  it("PostHog privacy: strips tokens from links, drops admin, removes click text on private pages", () => {
    expect(safeUrl("https://jobsanytime.net/alerts/confirm?token=abc&utm_source=email")).toBe("https://jobsanytime.net/alerts/confirm?utm_source=email");
    expect(safeUrl("https://jobsanytime.net/employer/payment/success?session_id=cs_123")).toBe("https://jobsanytime.net/employer/payment/success");
    expect(scrubEvent({ event: "$pageview", properties: { $pathname: "/admin/users" } })).toBeNull();
    const e = scrubEvent({ event: "$autocapture", properties: { $pathname: "/employer/applicants", $el_text: "Sarah Cohen", $elements_chain: 'a:text="Sarah Cohen"nth-child="1"' } });
    expect(e?.properties?.["$el_text"]).toBeUndefined();
    expect(String(e?.properties?.["$elements_chain"])).not.toContain("Sarah");
    const pub = scrubEvent({ event: "$autocapture", properties: { $pathname: "/jobs", $el_text: "Apply now" } });
    expect(pub?.properties?.["$el_text"]).toBe("Apply now");
  });
});

describe("trackProps (named events)", () => {
  it("keeps only safe keys and drops emails, phone-like numbers and empties", () => {
    expect(trackProps({ slug: "bookkeeper-lakewood", q: "driver", results: 12, guest: true, email: "a@b.com", name: "Moshe", loc: "", step: 2 }))
      .toEqual({ slug: "bookkeeper-lakewood", q: "driver", results: 12, guest: true, step: 2 });
    expect(trackProps({ q: "call me 7325551234" })).toEqual({});
    expect(trackProps({ q: "me@x.com" })).toEqual({});
  });
  it("lists every event name once", () => {
    expect(new Set(TRACK_EVENTS).size).toBe(TRACK_EVENTS.length);
  });
});

describe("PostHog error noise filter", () => {
  const ex = (v: string) => ({ event: "$exception", properties: { $pathname: "/jobs", $exception_values: [v] } });
  it("drops scanner, ResizeObserver and empty cross-site errors", () => {
    expect(scrubEvent(ex("Non-Error promise rejection captured with value: Object Not Found Matching Id:14, MethodName:update, ParamCount:4"))).toBeNull();
    expect(scrubEvent(ex("ResizeObserver loop completed with undelivered notifications."))).toBeNull();
    expect(scrubEvent(ex("Script error."))).toBeNull();
  });
  it("keeps real errors and other events", () => {
    expect(scrubEvent(ex("TypeError: Failed to fetch"))).not.toBeNull();
    expect(scrubEvent({ event: "$pageview", properties: { $pathname: "/jobs" } })).not.toBeNull();
  });
});
