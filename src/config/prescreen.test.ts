import { describe, expect, it } from "vitest";
import { canStartInterview, interviewCost, PRESCREEN } from "./prescreen";

describe("prescreening pricing", () => {
  it("voice $0.50 and video $1 per 10 min", () => {
    expect(interviewCost("voice", 10)).toBe(0.5);
    expect(interviewCost("video", 10)).toBe(1);
    expect(interviewCost("video", 12)).toBe(2);
  });
  it("max 5 questions, 2 min per answer, 10 min total, 90-day retention", () => {
    expect([PRESCREEN.maxQuestions, PRESCREEN.answerSeconds, PRESCREEN.totalMinutes, PRESCREEN.retentionDays]).toEqual([5, 120, 10, 90]);
    expect(PRESCREEN.topUps).toEqual([10, 25, 50]);
  });
  it("pauses new interviews when credits run out or the job limit is hit", () => {
    expect(canStartInterview(0.4, 0, null, "voice")).toBe(false);
    expect(canStartInterview(10, 24.5, 25, "video")).toBe(false);
    expect(canStartInterview(10, 0, 25, "video")).toBe(true);
  });
});
