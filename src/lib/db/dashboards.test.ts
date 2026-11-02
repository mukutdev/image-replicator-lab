import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { employerDashboardSchema, employerTabCounts, seekerDashboardSchema } from "./dashboards";
describe("dashboard response contract", () => {
  it("retains actual seeker counts and empty records without invented defaults", () => {
    const d = seekerDashboardSchema.parse({ name: null, email: null, counts: { applications: 0, interviews: 0, hired: 0, saved: 0, alerts: 0 }, profile: { headline: null, city: null, state: null, market_slug: null, preferred_categories: [], has_resume: false, phone: null, complete_pct: 0 }, recent_applications: [], recommended_jobs: [] });
    expect(d.counts).toEqual({ applications: 0, interviews: 0, hired: 0, saved: 0, alerts: 0 });
    expect(d.recommended_jobs).toEqual([]);
    expect(d.name).toBeNull();
  });
  it("uses exact employer status counts rather than the capped jobs array", () => {
    const d = employerDashboardSchema.parse({ name: null, companies: [], counts: { live: 51, in_review: 2, drafts: 3, needs_changes: 4, paused: 5, closed: 6, applicants: 7, applicants_new: 8, interviews: 9, free_post_open: 1 }, jobs: [], recent_applicants: [], paid_total_cents: 8900 });
    expect(employerTabCounts(d)).toEqual({ Live: 56, "In review": 2, Drafts: 3, "Needs changes": 4, Closed: 6 });
    expect(d.paid_total_cents).toBe(8900);
  });
});