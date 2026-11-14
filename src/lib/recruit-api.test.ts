import { describe, expect, it, vi } from "vitest";
import {
  defaultRecruitMessage,
  myLiveJobs,
  liveJobsQuery,
  selectRecruitJob,
  previewRecruitMessage,
  recruitTierCounts,
  selectStrongCandidates,
  toggleRecruitSelection,
  RECRUIT_MAX_SELECTED,
} from "./recruit-api";

const database = vi.hoisted(() => {
  const eq = vi.fn();
  const select = vi.fn();
  const order = vi.fn().mockResolvedValue({ data: [], error: null });
  const chain = { select, eq, order };
  eq.mockReturnValue(chain);
  select.mockReturnValue(chain);
  return { from: vi.fn().mockReturnValue(chain), eq };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: database }));

describe("company-scoped live jobs", () => {
  it("sends the employer company filter", async () => {
    database.eq.mockClear();
    await myLiveJobs("company-a");
    expect(database.from).toHaveBeenCalledWith("jobs");
    expect(database.eq).toHaveBeenCalledWith("company_id", "company-a");
    expect(database.eq).toHaveBeenCalledWith("status", "active");
  });
  it("isolates query keys by company", () => {
    expect(liveJobsQuery("user-a", "company-a").queryKey).toEqual(["employer", "recruit", "live-jobs", "user-a", "company-a"]);
    expect(liveJobsQuery("user-a", "company-a").queryKey).not.toEqual(liveJobsQuery("user-a", "company-b").queryKey);
  });
  const jobs = [
    { id: "own-first", title: "First", post_type: "standard", created_at: "2026-11-14" },
    { id: "own-second", title: "Second", post_type: "standard", created_at: "2026-11-13" },
  ];
  it("ignores another company's URL job without preselecting it", () => {
    expect(selectRecruitJob(jobs, "other-company-job")?.id).toBe("own-first");
    expect(selectRecruitJob([], "other-company-job")).toBeUndefined();
  });
  it("preselects a known company job", () => {
    expect(selectRecruitJob(jobs, "own-second")?.id).toBe("own-second");
  });
});

describe("recruit message preview", () => {
  it("replaces {first_name} with the sample name", () => {
    expect(previewRecruitMessage("Hi {first_name}, are you free Sundays?")).toBe("Hi Sarah, are you free Sundays?");
  });
  it("replaces every occurrence, any case", () => {
    expect(previewRecruitMessage("{FIRST_NAME} / {First_Name}", "Moshe")).toBe("Moshe / Moshe");
  });
  it("leaves other placeholders alone", () => {
    expect(previewRecruitMessage("Hi {first_name}, see {job_title}")).toBe("Hi Sarah, see {job_title}");
  });
  it("default message uses the job title and company", () => {
    expect(defaultRecruitMessage("Bookkeeper", "Gold's Shoes")).toContain("hiring a Bookkeeper at Gold's Shoes");
    expect(defaultRecruitMessage("Bookkeeper", "Gold's Shoes")).toContain("{first_name}");
  });
});

describe("recruit selection cap", () => {
  it("adds and removes ids", () => {
    expect(toggleRecruitSelection([], "a")).toEqual(["a"]);
    expect(toggleRecruitSelection(["a", "b"], "a")).toEqual(["b"]);
  });
  it("refuses to select more than 25", () => {
    const full = Array.from({ length: RECRUIT_MAX_SELECTED }, (_, i) => `c${i}`);
    expect(toggleRecruitSelection(full, "new")).toBeNull();
    expect(toggleRecruitSelection(full, "c0")).toHaveLength(RECRUIT_MAX_SELECTED - 1);
  });
  it("select all Strong caps at 25 and skips non-contactable", () => {
    const candidates = Array.from({ length: 30 }, (_, i) => ({
      candidate_id: `s${i}`,
      tier: "strong" as const,
      can_contact: i !== 0,
    }));
    const picked = selectStrongCandidates(candidates);
    expect(picked).toHaveLength(RECRUIT_MAX_SELECTED);
    expect(picked).not.toContain("s0");
  });
  it("select all Strong ignores Good and Potential", () => {
    const picked = selectStrongCandidates([
      { candidate_id: "a", tier: "good", can_contact: true },
      { candidate_id: "b", tier: "strong", can_contact: true },
      { candidate_id: "c", tier: "potential", can_contact: true },
    ]);
    expect(picked).toEqual(["b"]);
  });
});

describe("recruit tier counts", () => {
  it("counts each tier", () => {
    expect(recruitTierCounts([
      { tier: "strong" }, { tier: "strong" }, { tier: "good" }, { tier: "potential" }, { tier: null },
    ])).toEqual({ total: 5, strong: 2, good: 1, potential: 1 });
  });
});
