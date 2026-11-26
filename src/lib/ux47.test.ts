import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), functions: { invoke: vi.fn() } } }));

import { employerJobLabel, employerJobState, seekerJobStatusLabel } from "@/lib/job-status";
import { completedPayments, unfinishedPayments } from "@/lib/payments";
import { cleanResumeFileName, displayResumeFileName } from "@/lib/resume-file";
import { planPostUse } from "@/lib/plans";
import { homeAudience } from "@/lib/home-config";
import { jobLocationName } from "@/lib/public-jobs";
import { popularSearch } from "@/lib/jobs-url";
import { statusConfirmCopy } from "@/lib/employer-jobs";

const future = new Date(Date.now() + 86_400_000).toISOString();
const past = new Date(Date.now() - 86_400_000).toISOString();

describe("UX-47 shared job statuses", () => {
  it("Live means active and not expired; Paused is never Live", () => {
    expect(employerJobState({ status: "active", expires_at: future })).toBe("live");
    expect(employerJobState({ status: "active", expires_at: past })).toBe("closed");
    expect(employerJobState({ status: "paused", expires_at: future })).toBe("paused");
  });

  it("uses In review, Draft and Closed consistently, including rejected jobs", () => {
    expect(employerJobLabel({ status: "pending_approval" })).toBe("In review");
    expect(employerJobLabel({ status: "draft" })).toBe("Draft");
    expect(employerJobLabel({ status: "rejected" })).toBe("Closed");
    expect(employerJobLabel({ status: "expired" })).toBe("Closed");
  });

  it("a paused seeker job is On hold, not Job closed", () => {
    expect(seekerJobStatusLabel("paused")).toBe("On hold");
    expect(seekerJobStatusLabel("closed")).toBe("Job closed");
    expect(seekerJobStatusLabel("expired")).toBe("Job closed");
    expect(seekerJobStatusLabel("active")).toBeNull();
  });
});

describe("UX-47 billing", () => {
  const rows = [{ status: "paid" }, { status: "refunded" }, { status: "pending" }, { status: "expired" }, { status: "failed" }];
  it("only paid and refunded payments sit in Payment history", () => {
    expect(completedPayments(rows).map(r => r.status)).toEqual(["paid", "refunded"]);
  });
  it("unfinished checkouts stay separate", () => {
    expect(unfinishedPayments(rows).map(r => r.status)).toEqual(["pending", "expired", "failed"]);
  });
  it("plan posting states exact use and no charge", () => {
    expect(planPostUse(2, 5)).toBe("2 of 5 posts used, no charge");
    expect(planPostUse(3, null)).toBe("3 posts used, no charge");
  });
});

describe("UX-47 seeker details", () => {
  it("saves a clean original resume filename and never needs the storage path", () => {
    expect(cleanResumeFileName("C:\\fakepath\\Sarah <Resume>.pdf")).toBe("Sarah Resume.pdf");
    expect(displayResumeFileName("Sarah Resume.pdf")).toBe("Sarah Resume.pdf");
    expect(displayResumeFileName(null)).toBe("Resume.pdf");
  });
  it("asks before hiring with the exact email warning", () => {
    expect(statusConfirmCopy("hired", "Sarah")?.body).toContain("This emails the candidate. Continue?");
  });
});

describe("UX-47 public pages", () => {
  it("uses seeker or employer actions and keeps signed-out actions unchanged", () => {
    expect(homeAudience(["candidate"])).toBe("seeker");
    expect(homeAudience(["employer"])).toBe("employer");
    expect(homeAudience(["candidate", "employer"])).toBe("employer");
    expect(homeAudience([])).toBe("guest");
  });
  it("uses the same configured market name on cards and filters", () => {
    expect(jobLocationName({ city: "Williamsburg", state: "NY", market_slug: "williamsburg-brooklyn" })).toBe("Williamsburg, Brooklyn");
  });
  it("Remote quick search is a work-arrangement filter, not a keyword", () => {
    expect(popularSearch("Remote")).toEqual({ mode: "remote" });
    expect(popularSearch("Sales")).toEqual({ q: "Sales" });
  });
});
