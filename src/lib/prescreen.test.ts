import { describe, expect, it, vi, beforeEach } from "vitest";
const { rpc, invoke } = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, functions: { invoke } } }));
import { firstPendingStep, getJobPrescreen, getMyPrescreen, getPublicPrescreen, interviewLinkLabel, mediaExt, myPrescreenSchema, prescreenInputSchema, prescreenBadge, publicPrescreenText, saveJobPrescreen, suggestQuestions, INTERVIEW_MAX_BYTES } from "./prescreen";
import { findFairHiringIssues } from "./fair-hiring";
const form = { mode: "written" as const, media: "choose" as const, required: false, follow_ups: true, questions: [{ text: "Tell us about your experience.", required: true }] };
beforeEach(() => { vi.resetAllMocks(); });
describe("interview setup", () => {
  it("requires 1 to 5 questions when enabled", () => {
    expect(prescreenInputSchema.safeParse({ ...form, questions: [] }).success).toBe(false);
    expect(prescreenInputSchema.safeParse({ ...form, questions: Array(5).fill(form.questions[0]) }).success).toBe(true);
    expect(prescreenInputSchema.safeParse({ ...form, questions: Array(6).fill(form.questions[0]) }).success).toBe(false);
  });
  it("accepts only question lengths from 5 through 300", () => {
    for (const [length, valid] of [[4, false], [5, true], [300, true], [301, false]] as const) expect(prescreenInputSchema.safeParse({ ...form, questions: [{ text: "x".repeat(length), required: false }] }).success).toBe(valid);
  });
  it("allows Off without questions", () => { expect(prescreenInputSchema.safeParse({ ...form, mode: "off", questions: [] }).success).toBe(true); });
  it("loads real server allowance and counts without calling AI", async () => {
    rpc.mockResolvedValue({ data: { ...form, allowance: 0, used: 0, completed: 0 }, error: null });
    expect((await getJobPrescreen("job-1")).allowance).toBe(0);
    expect(rpc).toHaveBeenCalledWith("employer_get_prescreen", { _job_id: "job-1" }); expect(invoke).not.toHaveBeenCalled();
  });
  it("saves reordered questions and required flags without AI", async () => {
    rpc.mockResolvedValue({ data: {}, error: null });
    await saveJobPrescreen("job-1", form);
    expect(rpc).toHaveBeenCalledWith("employer_save_prescreen", { _job_id: "job-1", _mode: "written", _media: "choose", _required: false, _follow_ups: true, _questions: form.questions }); expect(invoke).not.toHaveBeenCalled();
  });
  it("suggests questions only via the specified explicit AI action", async () => {
    invoke.mockResolvedValue({ data: { ok: true, questions: ["What experience do you have?"] }, error: null });
    expect(await suggestQuestions("job-1")).toEqual(["What experience do you have?"]);
    expect(invoke).toHaveBeenCalledWith("prescreen-ai", { body: { action: "suggest_questions", job_id: "job-1" } });
  });
  it("surfaces server messages unchanged", async () => {
    rpc.mockResolvedValue({ error: { message: "Job not found" } });
    await expect(saveJobPrescreen("job-1", form)).rejects.toThrow("Job not found");
    invoke.mockResolvedValue({ data: { ok: false, message: "Try again later" }, error: null });
    await expect(suggestQuestions("job-1")).rejects.toThrow("Try again later");
  });
  it("warns for Shomer Shabbos without blocking saving", () => {
    const text = "Are you Shomer Shabbos?";
    expect(findFairHiringIssues(text)).toEqual(["Shomer Shabbos"]);
    expect(prescreenInputSchema.safeParse({ ...form, questions: [{ text, required: true }] }).success).toBe(true);
  });
  it("reads the backend's minimal Off public response", async () => {
    rpc.mockResolvedValue({ data: { mode: "off" }, error: null });
    expect(publicPrescreenText(await getPublicPrescreen("job-1"))).toBeNull();
  });
  it("uses real completed counts and preserves full-spot apply availability", () => {
    expect(prescreenBadge({ mode: "ai", completed: 3 })).toContain("3 done");
    expect(publicPrescreenText({ mode: "ai", full: true, questions: 5 })).toContain("you can still apply");
  });
});