import { describe, expect, it } from "vitest";
import { canUndoHire, hiredAt, isBackMove, previousStage, reachedStages, stageActions } from "./application-stages";
import { unseen } from "./employer-seen";

describe("applicant stages", () => {
  it("moves back exactly one stage, never from New", () => {
    expect(previousStage("applied")).toBeNull();
    expect(previousStage("reviewed")).toBe("applied");
    expect(previousStage("interview")).toBe("reviewed");
    expect(previousStage("hired")).toBe("interview");
  });
  it("hides Move back at New and Not a fit at Hired", () => {
    expect(stageActions("applied").moveBack).toBeNull();
    expect(stageActions("hired").notAFit).toBe(false);
    expect(stageActions("hired").undoHire).toBe(true);
    expect(stageActions("hired").moveBack).toBeNull();
    expect(stageActions("not_a_fit").reopen).toBe(true);
    expect(stageActions("not_a_fit").notAFit).toBe(false);
  });
  it("allows Undo hire only within 14 days", () => {
    const now = Date.parse("2026-11-16T12:00:00Z");
    expect(canUndoHire("2026-11-03T12:00:00Z", now)).toBe(true);
    expect(canUndoHire("2026-11-01T11:00:00Z", now)).toBe(false);
  });
  it("reads the latest hire date and spots back moves", () => {
    const rows = [
      { changed_at: "2026-11-10", changed_by_name: "Proto", from_status: "interview" as const, to_status: "hired" as const, reason: "" },
      { changed_at: "2026-11-05", changed_by_name: "Proto", from_status: "interview" as const, to_status: "reviewed" as const, reason: "Wrong person" },
    ];
    expect(hiredAt(rows)).toBe("2026-11-10");
    expect(isBackMove(rows[1]!)).toBe(true);
    expect(isBackMove(rows[0]!)).toBe(false);
  });
  it("lists seeker stages oldest first", () => {
    const r = reachedStages([
      { changed_at: "2026-11-05", changed_by_name: "", from_status: null, to_status: "reviewed", reason: "" },
      { changed_at: "2026-11-03", changed_by_name: "", from_status: null, to_status: "applied", reason: "" },
    ]);
    expect(r.map((s) => s.status)).toEqual(["applied", "reviewed"]);
  });
  it("marks only unopened items as new", () => {
    expect(unseen(["a", "b"], (x) => x, new Set(["a"]))).toEqual(["b"]);
    expect(unseen(["a"], (x) => x, undefined)).toEqual([]);
  });
});
