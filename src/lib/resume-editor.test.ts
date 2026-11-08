import { describe, expect, it } from "vitest";
import { bulletCounterState, insertBullet, removeEmptyBullet } from "./resume-editor";

describe("resume bullet editing", () => {
  it("inserts an empty bullet immediately below and targets it for focus", () => {
    expect(insertBullet(["First", "Last"], 0)).toEqual({ bullets: ["First", "", "Last"], focus: 1 });
  });
  it("deletes an empty bullet and targets the previous bullet", () => {
    expect(removeEmptyBullet(["First", "", "Last"], 1)).toEqual({ bullets: ["First", "Last"], focus: 0 });
    expect(removeEmptyBullet(["First"], 0)).toBeNull();
  });
  it("hides the counter through 250 characters", () => {
    expect(bulletCounterState(0)).toBe("hidden"); expect(bulletCounterState(250)).toBe("hidden");
  });
  it("shows amber only over 250 through 300 characters", () => {
    expect(bulletCounterState(251)).toBe("warning"); expect(bulletCounterState(300)).toBe("warning");
  });
  it("shows red only over 300 characters", () => {
    expect(bulletCounterState(301)).toBe("over");
  });
});