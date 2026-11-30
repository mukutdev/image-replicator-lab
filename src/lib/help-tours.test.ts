import { describe, expect, it } from "vitest";
import { availableSteps, createTourMemory, EMPLOYER_TOURS, TOUR_PADDING, TOUR_START_DELAY, tourCardPosition, tourForPage, toursForRole, tourSeenKey } from "./help-tours";

describe("help tour rules", () => {
  it("delays first-visit start by 600ms", () => expect(TOUR_START_DELAY).toBe(600));
  it("pads the target by eight pixels", () => expect(TOUR_PADDING).toBe(8));
  it("scopes seen keys to user and tour version", () => {
    expect(tourSeenKey("user-a", { id: "billing", version: 1 })).toBe("ja-tour:user-a:billing:v1");
    expect(tourSeenKey("user-b", { id: "billing", version: 1 })).not.toBe(tourSeenKey("user-a", { id: "billing", version: 1 }));
    expect(tourSeenKey("user-a", { id: "billing", version: 2 })).not.toBe(tourSeenKey("user-a", { id: "billing", version: 1 }));
  });
  it("remembers seen state across provider lifetimes", () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    const memory = createTourMemory(storage);
    expect(memory.has("a")).toBe(false); memory.mark("a");
    expect(createTourMemory(storage).has("a")).toBe(true); expect(memory.has("b")).toBe(false);
  });
  it("keeps seen state in memory when storage is blocked", () => {
    const memory = createTourMemory({ getItem: () => { throw new Error("Blocked"); }, setItem: () => { throw new Error("Blocked"); } });
    expect(memory.has("a")).toBe(false); expect(() => memory.mark("a")).not.toThrow(); expect(memory.has("a")).toBe(true);
  });
  it("allows a new version and a different user to have a first visit", () => {
    const memory = createTourMemory(null);
    memory.mark(tourSeenKey("a", { id: "post", version: 1 }));
    expect(memory.has(tourSeenKey("a", { id: "post", version: 2 }))).toBe(false);
    expect(memory.has(tourSeenKey("b", { id: "post", version: 1 }))).toBe(false);
  });
  it("skips missing and hidden targets but keeps centered steps", () => {
    const welcome = { title: "Welcome", body: "Hello" };
    const visible = { target: "[data-tour=visible]", title: "Visible", body: "Here" };
    const absent = { target: "[data-tour=missing]", title: "Missing", body: "Not here" };
    expect(availableSteps([welcome, absent, visible], selector => selector === visible.target)).toEqual([welcome, visible]);
  });
  it("agency clients guides are agency-only", () => {
    expect(toursForRole("employer", false).some(t => t.id === "employer-clients")).toBe(false);
    expect(toursForRole("employer", true).some(t => t.id === "employer-clients")).toBe(true);
  });
  it("does not introduce job seeker or admin tours before UX-57b", () => {
    expect(toursForRole("candidate", false)).toEqual([]); expect(toursForRole("admin", false)).toEqual([]);
  });
  it("resolves posting separately from job management", () => {
    expect(tourForPage(EMPLOYER_TOURS, "/employer/jobs/new")?.id).toBe("employer-post");
    expect(tourForPage(EMPLOYER_TOURS, "/employer/jobs/")?.id).toBe("employer-jobs");
  });
  it("reuses the screening guide on real per-job pages", () => {
    expect(tourForPage(EMPLOYER_TOURS, "/employer/prescreening/job-id")?.id).toBe("employer-screening");
  });
  it("uses the suggested guide for the suggested tab", () => {
    expect(tourForPage(EMPLOYER_TOURS, "/employer/applicants", true)?.id).toBe("employer-suggested");
    expect(tourForPage(EMPLOYER_TOURS, "/employer/applicants", false)?.id).toBe("employer-applicants");
  });
  it("leaves unavailable pages without an automatic tour", () => {
    expect(tourForPage(EMPLOYER_TOURS, "/employer/receipt/some-id")).toBeUndefined();
  });
  it("docks phone cards at full width", () => {
    expect(tourCardPosition({ top: 20, left: 20, width: 100, height: 40 }, { width: 375, height: 812 }, 240)).toEqual({ top: 572, left: 0, width: 375 });
  });
  it("keeps desktop cards within the viewport and caps width at 340", () => {
    const position = tourCardPosition({ top: 760, left: 1260, width: 120, height: 40 }, { width: 1440, height: 900 }, 260);
    expect(position.width).toBe(340); expect(position.left + position.width).toBeLessThanOrEqual(1424); expect(position.top + 260).toBeLessThanOrEqual(884);
  });
});