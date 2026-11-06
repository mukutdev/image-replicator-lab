import { describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { getEmployerJobsPage, jobExpiry, jobPageParams, jobPageNumbers } from "./employer-jobs-page";

describe("employer jobs pagination", () => {
  it("requests 20 rows beyond the dashboard's 50-row cap with search and sort", async () => {
    rpc.mockResolvedValueOnce({ data: { total: 57, limit: 20, offset: 40, jobs: [] }, error: null });
    const result = await getEmployerJobsPage({ tab: "live", q: "teacher", sort: "applicants", page: 3 });
    expect(rpc).toHaveBeenLastCalledWith("employer_jobs_page", { _tab: "live", _q: "teacher", _sort: "applicants", _limit: 20, _offset: 40 });
    expect(result.total).toBe(57);
  });
  it("uses the live server tab including paused jobs and validates URL input", () => {
    expect(jobPageParams({ tab: "live", page: -1 })).toEqual({ tab: "live", page: 1, q: "", sort: "newest" });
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
