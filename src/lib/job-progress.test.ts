import { describe, expect, it } from "vitest";
import { progressForJob, TAB_STATUSES } from "./job-progress";
describe("job progress", () => {
  it("shows paid as complete and review current after payment", () => { const p = progressForJob({ status: "pending_approval", post_type: "featured", paid_at: "2026-10-31" }); expect(p.steps).toEqual(["Draft", "Paid", "In review", "Live"]); expect(p.current).toBe(2); });
  it("omits the paid step for free jobs", () => { expect(progressForJob({ status: "pending_approval", post_type: "free", paid_at: null }).steps).toEqual(["Draft", "In review", "Live"]); });
  it("groups rejected jobs as Closed while keeping them outside live progression", () => { const p = progressForJob({ status: "rejected", post_type: "standard", paid_at: "2026-10-31" }); expect(p.state).toBe("Closed"); expect(p.exceptional).toBe(true); });
  it.each(["paused", "closed", "expired"])("keeps %s separate from live progression", (status) => { expect(progressForJob({ status, post_type: "free", paid_at: null }).exceptional).toBe(true); });
  it("groups every database status into exactly one tab", () => { const states = Object.values(TAB_STATUSES).flat(); expect(states.sort()).toEqual(["active", "closed", "draft", "expired", "paused", "pending_approval", "rejected"]); });
});