import { describe, expect, it } from "vitest";
import { canResubmitJob, rejectionReasonSchema } from "./job-review";
describe("job rejection", () => {
  it("requires a reason", () => { expect(rejectionReasonSchema.safeParse("   ").success).toBe(false); });
  it("allows at most 500 characters", () => { expect(rejectionReasonSchema.safeParse("a".repeat(500)).success).toBe(true); expect(rejectionReasonSchema.safeParse("a".repeat(501)).success).toBe(false); });
  it("resubmits rejected paid jobs without a second payment", () => { expect(canResubmitJob({ status: "rejected", post_type: "featured", paid_at: "2026-10-31" })).toBe(true); });
  it("resubmits rejected free jobs", () => { expect(canResubmitJob({ status: "rejected", post_type: "free", paid_at: null })).toBe(true); });
  it("does not bypass payment for unpaid paid jobs", () => { expect(canResubmitJob({ status: "rejected", post_type: "standard", paid_at: null })).toBe(false); });
});