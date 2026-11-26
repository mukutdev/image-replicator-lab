import { beforeEach, describe, expect, it, vi } from "vitest";
const { rpc, invoke } = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, functions: { invoke } } }));
vi.mock("@/lib/ai-job-writer", () => ({ categoriesForAi: () => [{ slug: "education", name: "Education", subcategories: [{ slug: "teacher", name: "Teacher" }] }] }));
import { BULK_MAX_CHARS, bulkJobSchema, hasTrialPay, recruiterTrialAction, splitJobs, startTrial, submitTrial, submitTrialBatch, trialDaysLeft, trialQuery, trialSchema, TRIAL_POSITIONS, type BulkDraft } from "./recruiter-trial";
import { postTypeFor } from "./employer-launch";
import { jobSchema } from "./db/jobs";

const job = bulkJobSchema.parse({ title: "Teacher", company_name: null, description: "Teach students and prepare detailed lessons.", category_slug: "education", subcategory_slug: "teacher", employment_type: "part_time", work_arrangement: "on_site", city: "Brooklyn", state: "NY", salary_min: 35, salary_max: 45, salary_period: "hour", notices: ["Check the hours."] });
const id = "00000000-0000-4000-8000-000000000001";
beforeEach(() => { rpc.mockReset(); invoke.mockReset(); });
describe("recruiter trial contracts", () => {
  it("continues an employer's active started trial without starting another", () => {
    expect(recruiterTrialAction(true, trialSchema.parse({ started: true, active: true }))).toBe("continue");
  });
  it("offers plans for an employer's ended trial", () => {
    expect(recruiterTrialAction(true, trialSchema.parse({ started: true, active: false }))).toBe("plans");
  });
  it("keeps the start action for visitors, seekers and employers without a trial", () => {
    expect(recruiterTrialAction(false, undefined)).toBe("start");
    expect(recruiterTrialAction(false, trialSchema.parse({ started: true, active: true }))).toBe("start");
    expect(recruiterTrialAction(true, trialSchema.parse({ started: false }))).toBe("start");
  });
  it("sends each of the five exact hiring ranges", async () => {
    expect(TRIAL_POSITIONS).toEqual(["1-30", "31-60", "61-100", "101-200", "200+"]);
    rpc.mockResolvedValue({ data: { ok: true, active: true, ends_at: "2026-12-10T12:00:00Z" }, error: null });
    for (const value of TRIAL_POSITIONS) {
      await startTrial(value);
      expect(rpc).toHaveBeenLastCalledWith("start_recruiter_trial", { _positions: value });
    }
  });
  it("never starts a trial without a chosen range", async () => {
    await expect(startTrial("")).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("retains active and ended already-running responses", async () => {
    for (const active of [true, false]) {
      rpc.mockResolvedValueOnce({ data: { ok: true, already: true, active, ends_at: "2026-12-10T12:00:00Z" }, error: null });
      expect(await startTrial("200+")).toMatchObject({ already: true, active });
    }
  });
  it("uses the server trial counts and supports a company not yet set up", async () => {
    expect(trialSchema.parse({ started: false }).started).toBe(false);
    rpc.mockResolvedValueOnce({ data: { started: true, active: true, ends_at: "2026-12-10T12:00:00Z", positions: "31-60", active_posts: 7, max_active_posts: 50 }, error: null });
    expect(await trialQuery("user").queryFn()).toMatchObject({ active_posts: 7, max_active_posts: 50, positions: "31-60" });
    expect(rpc).toHaveBeenLastCalledWith("my_trial");
  });
  it("shows 14 days at trial start and never negative days", () => {
    expect(trialDaysLeft("2026-12-10T12:00:00Z", Date.parse("2026-11-26T12:00:00Z"))).toBe(14);
    expect(trialDaysLeft("2026-11-25T12:00:00Z", Date.parse("2026-11-26T12:00:00Z"))).toBe(0);
  });
  it("keeps start errors unchanged", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "Please set up your company first" } });
    await expect(startTrial("1-30")).rejects.toThrow("Please set up your company first");
  });
  it("submits trial drafts by ID without payment", async () => {
    rpc.mockResolvedValueOnce({ data: { ok: true, job_id: id }, error: null });
    await submitTrial(id);
    expect(rpc).toHaveBeenCalledWith("employer_submit_with_trial", { _job_id: id });
    expect(postTypeFor("trial")).toBe("trial");
  });
  it("trial drafts use the existing job fields and preserve company label", () => {
    const parsed = jobSchema.parse({ ...job, company_id: id, post_type: "trial", employer_label: "School" });
    expect(parsed).toMatchObject({ company_id: id, post_type: "trial", employer_label: "School" });
  });
  it("trial pay accepts either salary endpoint but not missing pay", () => {
    expect(hasTrialPay({ salary_min: null, salary_max: null })).toBe(false);
    expect(hasTrialPay({ salary_min: 35, salary_max: null })).toBe(true);
    expect(hasTrialPay({ salary_min: null, salary_max: 45 })).toBe(true);
  });
});
describe("bulk jobs", () => {
  it.each([undefined, null])("keeps defaults and flags omitted or null job type and arrangement (%s)", async (missing) => {
    invoke.mockResolvedValueOnce({ data: { jobs: [{ ...job, employment_type: missing, work_arrangement: missing }] }, error: null });
    expect((await splitJobs("Teacher"))[0]).toMatchObject({ employment_type: "full_time", work_arrangement: "on_site", check_type_arrangement: true });
  });
  it("flags either missing choice but not explicitly provided choices", async () => {
    invoke.mockResolvedValueOnce({ data: { jobs: [{ ...job, employment_type: null }, { ...job, work_arrangement: null }, job] }, error: null });
    expect((await splitJobs("Teachers")).map(draft => draft.check_type_arrangement)).toEqual([true, true, false]);
  });
  it("sends the same category/subcategory contract as the single writer", async () => {
    invoke.mockResolvedValueOnce({ data: { jobs: [job] }, error: null });
    const result = await splitJobs("Teacher in Brooklyn");
    expect(invoke).toHaveBeenCalledWith("ai-job-split", { body: { text: "Teacher in Brooklyn", categories: [{ slug: "education", name: "Education", subcategories: [{ slug: "teacher", name: "Teacher" }] }] } });
    expect(result[0]).toMatchObject({ title: "Teacher", company_name: "", notices: ["Check the hours."] });
  });
  it("enforces the exact 15000-character maximum", async () => {
    expect(BULK_MAX_CHARS).toBe(15000);
    invoke.mockResolvedValueOnce({ data: { jobs: [] }, error: null });
    await splitJobs("x".repeat(15000));
    expect(invoke).toHaveBeenCalledTimes(1);
    await expect(splitJobs("x".repeat(15001))).rejects.toThrow();
    expect(invoke).toHaveBeenCalledTimes(1);
  });
  it("retains function error text", async () => {
    invoke.mockResolvedValueOnce({ data: { error: "Please paste at least one job." }, error: null });
    await expect(splitJobs("text")).rejects.toThrow("Please paste at least one job.");
  });
  it("continues after one trial job fails and preserves exact result text", async () => {
    const drafts: BulkDraft[] = [{ ...job, key: "one", id }, { ...job, key: "two", id: "00000000-0000-4000-8000-000000000002" }];
    const submit = vi.fn().mockRejectedValueOnce(new Error("Your trial allows 50 active jobs at a time.")).mockResolvedValueOnce({ ok: true });
    const report = vi.fn();
    await submitTrialBatch(drafts, report, submit);
    expect(submit).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledWith("one", { result: "Your trial allows 50 active jobs at a time." });
    expect(report).toHaveBeenCalledWith("two", { sent: true, result: "✓ Sent for review" });
  });
  it("does not re-submit successes or post unsaved changes", async () => {
    const submit = vi.fn(); const report = vi.fn();
    await submitTrialBatch([{ ...job, key: "sent", id, sent: true }, { ...job, key: "unsaved", id, unsaved: true }, { ...job, key: "new" }], report, submit);
    expect(submit).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledWith("unsaved", { result: "Save this job as a draft first." });
    expect(report).toHaveBeenCalledWith("new", { result: "Save this job as a draft first." });
  });
});