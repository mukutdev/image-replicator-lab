import { describe, expect, it, vi, beforeEach } from "vitest";
const { rpc, invoke } = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, functions: { invoke } } }));
import { applicantInterviewText, firstPendingStep, getJobPrescreen, getMyPrescreen, getPublicPrescreen, interviewLinkLabel, mediaExt, myPrescreenSchema, prescreenInputSchema, prescreenBadge, prescreenResultSchema, publicPrescreenText, resultStatusChip, saveJobPrescreen, scorecardCounts, sortResults, suggestQuestions, INTERVIEW_MAX_BYTES } from "./prescreen";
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
    expect(prescreenBadge({ mode: "ai", completed: 3 })).toBe("Screening · 3 done");
    expect(publicPrescreenText({ mode: "ai", full: true, questions: 5 })).toContain("you can still apply");
  });
});

describe("candidate interview page", () => {
  const payload = {
    session_id: "s1", status: "in_progress", mode: "ai", media: "voice", media_choice: "choose",
    required: false, follow_ups: true, answer_seconds: 120, retakes: 1, full: false, question_count: 2,
    questions: [
      { id: "q1", text: "Tell us about yourself.", required: true, position: 1 },
      { id: "q2", text: "Why this job?", required: false, position: 2 },
    ],
    answers: [],
  };
  it("parses the my_prescreen payload", async () => {
    rpc.mockResolvedValue({ data: payload, error: null });
    const p = await getMyPrescreen("app-1");
    expect(rpc).toHaveBeenCalledWith("my_prescreen", { _application_id: "app-1" });
    expect(p.questions).toHaveLength(2);
    expect(p.answer_seconds).toBe(120);
  });
  it("treats status none as no interview", () => {
    expect(myPrescreenSchema.parse({ status: "none" }).status).toBe("none");
  });
  it("resumes at the first unanswered question", () => {
    const p = myPrescreenSchema.parse(payload);
    expect(firstPendingStep(p)?.questionId).toBe("q1");
    const answered = myPrescreenSchema.parse({ ...payload, answers: [{ id: "a1", question_id: "q1", follow_up_of: null, prompt: "Tell us about yourself.", has_media: true, written_text: null, follow_up_prompt: null, retakes: 0 }] });
    expect(firstPendingStep(answered)?.questionId).toBe("q2");
  });
  it("resumes at a pending follow-up before the next question", () => {
    const p = myPrescreenSchema.parse({ ...payload, answers: [{ id: "a1", question_id: "q1", follow_up_of: null, prompt: "Tell us about yourself.", has_media: true, written_text: null, follow_up_prompt: "Can you give an example?", retakes: 0 }] });
    const step = firstPendingStep(p);
    expect(step?.followUpOf).toBe("a1");
    expect(step?.prompt).toBe("Can you give an example?");
  });
  it("returns null when every question and follow-up is answered", () => {
    const p = myPrescreenSchema.parse({ ...payload, answers: [
      { id: "a1", question_id: "q1", follow_up_of: null, prompt: "Tell us about yourself.", has_media: true, written_text: null, follow_up_prompt: "Example?", retakes: 0 },
      { id: "a2", question_id: null, follow_up_of: "a1", prompt: "Example?", has_media: true, written_text: null, follow_up_prompt: null, retakes: 0 },
      { id: "a3", question_id: "q2", follow_up_of: null, prompt: "Why this job?", has_media: true, written_text: null, follow_up_prompt: null, retakes: 0 },
    ] });
    expect(firstPendingStep(p)).toBeNull();
  });
  it("maps session status to the Applications link label", () => {
    expect(interviewLinkLabel("invited")).toBe("Start");
    expect(interviewLinkLabel("in_progress")).toBe("Continue");
    expect(interviewLinkLabel("submitted")).toBe("Done");
    expect(interviewLinkLabel("processed")).toBe("Done");
    expect(interviewLinkLabel("failed")).toBe("Done");
  });
  it("uses webm or mp4 extensions from the recorder mimeType", () => {
    expect(mediaExt("video/webm;codecs=vp9,opus")).toBe("webm");
    expect(mediaExt("audio/webm")).toBe("webm");
    expect(mediaExt("video/mp4")).toBe("mp4");
  });
  it("caps recordings at 25 MB", () => {
    expect(INTERVIEW_MAX_BYTES).toBe(25 * 1024 * 1024);
  });
});

describe("employer results and compare", () => {
  const row = (status: string, name = "A") => prescreenResultSchema.parse({
    session_id: `s-${name}`, application_id: "app", candidate_id: "cand", candidate_name: name,
    status, mode: "ai", media: "voice", submitted_at: null, summary: null, scorecard: [], answers: [],
  });
  it("orders Ready, Reviewing, In progress, Invited, failed last", () => {
    const sorted = sortResults([row("invited", "I"), row("failed", "F"), row("processed", "R"), row("submitted", "S"), row("in_progress", "P")]);
    expect(sorted.map((r) => r.status)).toEqual(["processed", "submitted", "in_progress", "invited", "failed"]);
  });
  it("orders Ready interviews by most Strong ratings and keeps ties stable", () => {
    const low = { ...row("processed", "L"), scorecard: [{ requirement: "A", rating: "strong" as const, evidence: null }] };
    const high = { ...row("processed", "H"), scorecard: [...low.scorecard, { requirement: "B", rating: "strong" as const, evidence: null }] };
    expect(sortResults([low, high, row("submitted", "S")]).map(r => r.candidate_name)).toEqual(["H", "L", "S"]);
  });
  it("maps statuses to the agreed chip labels", () => {
    expect(resultStatusChip("invited").label).toBe("Invited");
    expect(resultStatusChip("in_progress").label).toBe("In progress");
    expect(resultStatusChip("submitted").label).toBe("Reviewing…");
    expect(resultStatusChip("processed").label).toBe("Ready");
    expect(resultStatusChip("failed").label).toBe("Summary not available");
  });
  it("builds the mini scorecard counts", () => {
    expect(scorecardCounts([
      { requirement: "a", rating: "strong", evidence: null },
      { requirement: "b", rating: "strong", evidence: null },
      { requirement: "c", rating: "partial", evidence: null },
      { requirement: "d", rating: "not_shown", evidence: null },
    ])).toBe("2 Strong · 1 Partial · 1 Not shown");
    expect(scorecardCounts([])).toBe("");
  });
  it("maps the applicants panel interview line", () => {
    expect(applicantInterviewText("processed")).toEqual({ text: "Ready – view answers", ready: true });
    expect(applicantInterviewText("submitted")).toEqual({ text: "Reviewing…", ready: false });
    expect(applicantInterviewText("invited")).toEqual({ text: "Not done yet", ready: false });
  });
});
describe("compare recommendation", () => {
  it("sends the compare action with the selected sessions", async () => {
    const { compareInterviews } = await import("./prescreen");
    invoke.mockResolvedValue({ data: { ok: true, recommended_session_id: null, headline: "Close call", why: [], candidates: [], verify_next: [], missing_info: [] }, error: null });
    const r = await compareInterviews("job1", ["a", "b"]);
    expect(invoke).toHaveBeenCalledWith("prescreen-ai", { body: { action: "compare", job_id: "job1", session_ids: ["a", "b"] } });
    expect(r.recommended_session_id).toBeNull();
  });
  it("shows the server message when it fails", async () => {
    const { compareInterviews } = await import("./prescreen");
    invoke.mockResolvedValue({ data: { ok: false, message: "Pick ready interviews only." }, error: null });
    await expect(compareInterviews("job1", ["a", "b"])).rejects.toThrow("Pick ready interviews only.");
  });
});
