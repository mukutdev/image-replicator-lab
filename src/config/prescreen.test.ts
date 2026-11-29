import { hydratePackageFixtures } from "@/lib/package-fixtures.test-data";
import { beforeEach, describe, expect, it } from "vitest";
import { canStartInterview, overflowPrice, postAllowance, PRESCREEN } from "./prescreen";

describe("prescreening allowances", () => {
  it("posts use their separate server interview allowances; free posts none", () => {
    expect(postAllowance("standard")).toBe(150);
    expect(postAllowance("featured")).toBe(275);
    expect(postAllowance("free")).toBe(0);
  });
  it("overflow is $0.50 voice and $1 video", () => {
    expect(overflowPrice("voice")).toBe(0.5);
    expect(overflowPrice("video")).toBe(1);
  });
  it("max 5 questions, 2 min per answer, 10 min total, 90-day retention", () => {
    expect([PRESCREEN.maxQuestions, PRESCREEN.answerSeconds, PRESCREEN.totalMinutes, PRESCREEN.retentionDays]).toEqual([5, 120, 10, 90]);
  });
  it("interviews run inside the allowance, then stop at the spending limit", () => {
    expect(canStartInterview(12, 30, 0, 0, "video")).toBe(true);
    expect(canStartInterview(30, 30, 24.5, 25, "video")).toBe(false);
    expect(canStartInterview(30, 30, 0, 25, "video")).toBe(true);
    expect(canStartInterview(0, 0, 0, null, "voice")).toBe(false);
  });
});

beforeEach(hydratePackageFixtures);
