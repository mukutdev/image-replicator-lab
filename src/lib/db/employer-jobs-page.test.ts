import { describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { getEmployerJobsPage, jobExpiry, jobPageParams, jobPageNumbers } from "./employer-jobs-page";

describe("employer jobs pagination", () => {
  it("filters paused rows out of Live while retaining search, sort and pagination", async () => {
    const base = { id: "1", title: "Teacher", slug: "teacher", post_type: "free", paid: false, city: null, state: null, employment_type: "full_time", work_arrangement: "on_site", experience_level: null, created_at: "2026-01-01", published_at: null, expires_at: "2099-01-01", rejection_reason: null, applicants: 0, applicants_new: 0, waiting: 0, interview_mode: "off", interviews_done: 0 };
    rpc.mockResolvedValueOnce({ data: { total: 2, limit: 50, offset: 0, jobs: [{ ...base, status: "active", expired: false }, { ...base, id: "2", status: "paused", expired: false }] }, error: null });
    const result = await getEmployerJobsPage({ tab: "live", q: "teacher", sort: "applicants", page: 3 });
    expect(rpc).toHaveBeenLastCalledWith("employer_jobs_page", { _tab: "live", _q: "teacher", _sort: "applicants", _limit: 50, _offset: 0 });
    expect(result.total).toBe(1);
    expect(result.offset).toBe(40);
    expect(result.jobs).toEqual([]);
  });
  it("accepts the separate Paused tab and validates URL input", () => {
    expect(jobPageParams({ tab: "paused", page: -1 })).toEqual({ tab: "paused", page: 1, q: "", sort: "newest" });
    expect(jobPageParams({ tab: "live", page: -1 })).toEqual({ tab: "live", page: 1, q: "", sort: "newest" });
  });
  it("requests the new paused backend tab", async () => {
    rpc.mockResolvedValueOnce({ data: { total: 0, limit: 50, offset: 0, jobs: [] }, error: null });
    await getEmployerJobsPage({ tab: "paused", page: 1, q: "", sort: "newest" });
    expect(rpc).toHaveBeenLastCalledWith("employer_jobs_page", { _tab: "paused", _q: "", _sort: "newest", _limit: 50, _offset: 0 });
  });
  it("marks the five-day expiry boundary amber but not six days", () => {
    const now = Date.parse("2026-11-06T12:00:00Z");
    expect(jobExpiry({ status: "active", expired: false, expires_at: "2026-11-11T12:00:00Z" }, now).urgent).toBe(true);
    expect(jobExpiry({ status: "active", expired: false, expires_at: "2026-11-12T12:00:00Z" }, now).urgent).toBe(false);
  });
  it("honors server expiry even with a future expiry date", () => {
    expect(jobExpiry({ status: "closed", expired: true, expires_at: "2099-12-03" }).text).toBe("Closed on Dec 3, 2099");
  });
  it("shows the closing date instead of a countdown on closed jobs", () => {
    const now = Date.parse("2026-11-06T12:00:00Z");
    const closed = jobExpiry({ status: "closed", expired: false, expires_at: "2026-11-20T12:00:00Z", closed_at: "2026-11-05T12:00:00Z" }, now);
    expect(closed.text).toBe("Closed on Nov 5");
    expect(closed.urgent).toBe(false);
  });
  it("uses the expiry date for expired jobs and the closing date otherwise", () => {
    const now = Date.parse("2026-11-06T12:00:00Z");
    expect(jobExpiry({ status: "expired", expired: false, expires_at: "2026-11-04T12:00:00Z", closed_at: "2026-11-05T12:00:00Z" }, now).text).toBe("Closed on Nov 4");
    expect(jobExpiry({ status: "closed", expired: false, expires_at: null, closed_at: "2026-11-05T12:00:00Z" }, now).text).toBe("Closed on Nov 5");
    expect(jobExpiry({ status: "closed", expired: false, expires_at: null }, now)).toEqual({ text: "", urgent: false });
  });
  it("keeps page controls bounded for large job lists", () => {
    expect(jobPageNumbers(5, 100)).toEqual([1, 4, 5, 6, 100]);
  });
});
