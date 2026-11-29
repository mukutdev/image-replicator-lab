import { hydratePackageFixtures } from "@/lib/package-fixtures.test-data";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), rpc: vi.fn(), functions: { invoke: vi.fn() } } }));
import { alertFilterArgs, emptyAlertFilters } from "@/lib/db/alerts";
import { friendlyError } from "@/lib/db/errors";
import { descriptionShowsPay } from "@/lib/ai-job-writer";
import { isJobRow, jobRowsFromCache, cachedRelatedJobs } from "@/lib/related-jobs";
import { canUpgradeToFeatured, startUpgradeCheckout, upgradeButtonLabel } from "@/lib/featured-upgrade";
import { screeningLimitLines } from "@/config/prescreen";
import { PRICING } from "@/config/plans";
import { screeningRow } from "@/lib/screening-list";
import { findFairHiringIssues } from "@/lib/fair-hiring";
import { draftAgo } from "@/components/jobsanytime/DraftNotice";

describe("1 job alert filters", () => {
  it("none picked / empty pay sends nulls", () => expect(alertFilterArgs(emptyAlertFilters())).toEqual({ _employment_types: null, _min_pay: null, _min_pay_period: null }));
  it("0 pay = no minimum", () => expect(alertFilterArgs({ employmentTypes: [], minPay: "0", minPayPeriod: "week" })._min_pay).toBeNull());
  it("sends types, pay and period", () => expect(alertFilterArgs({ employmentTypes: ["full_time", "contract"], minPay: "25", minPayPeriod: "hour" })).toEqual({ _employment_types: ["full_time", "contract"], _min_pay: 25, _min_pay_period: "hour" }));
  it("shows RPC filter errors as-is", () => {
    expect(friendlyError({ message: "Invalid job type" })).toBe("Invalid job type");
    expect(friendlyError({ message: "Choose per hour, week, month or year for the minimum pay" })).toBe("Choose per hour, week, month or year for the minimum pay");
  });
});

describe("2 pay in a description", () => {
  it.each(["Pays $22", "22/hr", "25 per hour", "50k a year", "<p>$ 30</p>"])("detects %s", (t) => expect(descriptionShowsPay(t)).toBe(true));
  it.each(["Sunday shifts, 3 days a week", "Team of 25 people", "Call 718-555-0100"])("ignores %s", (t) => expect(descriptionShowsPay(t)).toBe(false));
});

describe("3 similar jobs only from full rows", () => {
  it("skips ID-only cache entries", () => {
    expect(isJobRow({ id: "a" })).toBe(false);
    expect(jobRowsFromCache([{ id: "a" }, { id: "b", title: "Cook", slug: "cook" }]).map((r) => r.id)).toEqual(["b"]);
    expect(jobRowsFromCache({ rows: [{ id: "c", title: "", slug: "x" }] })).toEqual([]);
  });
  it("never returns a card without a title", () => {
    const rows = cachedRelatedJobs([[{ id: "a" } as never, { id: "b", title: "Cook", slug: "cook", company: { name: "Acme" } } as never]], new Set(["a", "b"]), "z");
    expect(rows.map((r) => r.id)).toEqual(["b"]);
  });
});

describe("5 featured upgrade", () => {
  const future = new Date(Date.now() + 86_400_000).toISOString();
  it.each(["active", "pending_approval", "paused"])("standard %s is eligible", (status) => expect(canUpgradeToFeatured({ post_type: "standard", status, expires_at: future })).toBe(true));
  it("not for featured, free, drafts or expired", () => {
    expect(canUpgradeToFeatured({ post_type: "featured", status: "active", expires_at: future })).toBe(false);
    expect(canUpgradeToFeatured({ post_type: "free", status: "active", expires_at: future })).toBe(false);
    expect(canUpgradeToFeatured({ post_type: "standard", status: "draft", expires_at: future })).toBe(false);
    expect(canUpgradeToFeatured({ post_type: "standard", status: "active", expires_at: new Date(Date.now() - 1000).toISOString() })).toBe(false);
    expect(canUpgradeToFeatured({ post_type: "standard", status: "active", expired: true })).toBe(false);
  });
  it("label uses the configured label and price", () => expect(upgradeButtonLabel(60, "Upgrade to Advanced")).toBe("Upgrade to Advanced – $60"));
  it("sends the brief's checkout body and shows the function's error", async () => {
    let body: Record<string, unknown> = {};
    expect(await startUpgradeCheckout("j1", "https://x.test", async (b) => { body = b; return { data: { url: "https://stripe" }, error: null }; })).toBe("https://stripe");
    expect(body).toEqual({ action: "create_upgrade_checkout", job_id: "j1", origin: "https://x.test", return_path: "/employer/jobs" });
    await expect(startUpgradeCheckout("j1", "o", async () => ({ data: { error: "Job already featured" }, error: null }))).rejects.toThrow("Job already featured");
  });
});

describe("7/8 screening limits", () => {
  it("per job: free none, separate post counts, monthly from plans", () => {
    const lines = screeningLimitLines(PRICING);
    expect(lines[0]).toBe("Free posts: screening not included.");
    expect(lines.slice(1, 3)).toEqual(["Blast: up to 150 screened candidates per job.", "Advanced: up to 275 screened candidates per job."]);
    expect(lines.slice(3)).toEqual(["Employer Monthly: up to 100 screened candidates per job.", "Agency: up to 500 screened candidates per job.", "Premium: up to 1000 screened candidates per job."]);
  });
  it("screening list row", () => {
    expect(screeningRow({ id: "1", title: "A", post_type: "standard", interview_mode: "ai", interviews_done: 4 }, 30)).toEqual({ on: true, status: "On", usage: "4 of 30 screened", action: "Open" });
    expect(screeningRow({ id: "1", title: "A", post_type: "free", interview_mode: "off", interviews_done: 0 }, 30).action).toBe("Set up");
  });
});

describe("9 draft time", () => {
  it("time ago", () => { const now = 10_000_000; expect(draftAgo(now - 5 * 60000, now)).toBe("5 minutes ago"); expect(draftAgo(now - 2 * 3600000, now)).toBe("2 hours ago"); });
});

describe("12 fair hiring", () => {
  it("shomer shabbos is allowed", () => expect(findFairHiringIssues("Must be shomer shabbos. Shomer Shabbat preferred.")).toEqual([]));
  it("other patterns still flag", () => expect(findFairHiringIssues("frum only").length).toBeGreaterThan(0));
});

beforeEach(hydratePackageFixtures);
