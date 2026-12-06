import { describe, expect, it } from "vitest";
import { isWaiting, seekerReasonText } from "./feedback";

const now = new Date("2026-11-10T00:00:00Z").getTime();
const daysAgo = (n: number) => new Date(now - n * 86_400_000).toISOString();
describe("waiting 7+ days", () => {
  it("flags applied and reviewed older than 7 days", () => {
    expect(isWaiting({ status: "applied", updated_at: daysAgo(8) }, now)).toBe(true);
    expect(isWaiting({ status: "reviewed", updated_at: daysAgo(7.5) }, now)).toBe(true);
    expect(isWaiting({ status: "interview", updated_at: daysAgo(30) }, now)).toBe(true); // Dec 6: no decision after interview
  });
  it("ignores recent or answered applicants", () => {
    expect(isWaiting({ status: "applied", updated_at: daysAgo(6) }, now)).toBe(false);
    expect(isWaiting({ status: "hired", updated_at: daysAgo(30) }, now)).toBe(false);
    expect(isWaiting({ status: "not_a_fit", updated_at: daysAgo(30) }, now)).toBe(false);
  });
});
describe("seeker reason text", () => {
  it("uses the agreed sentences", () => {
    expect(seekerReasonText("position_filled")).toBe("The position has been filled.");
    expect(seekerReasonText("schedule_location")).toBe("The schedule or location wasn't the right match.");
    expect(seekerReasonText("other")).toBeNull();
  });
});
