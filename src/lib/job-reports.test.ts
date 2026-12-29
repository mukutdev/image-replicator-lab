import { describe, expect, it } from "vitest";
import { REPORT_REASONS, reasonLabel } from "./job-reports";
import { UPCOMING_PATHS } from "@/config/features";

describe("job reports", () => {
  it("offers the six reasons the database accepts", () => {
    expect(REPORT_REASONS.map((r) => r.value)).toEqual(["scam", "wrong_info", "filled", "offensive", "duplicate", "other"]);
  });
  it("labels known reasons and passes unknown ones through", () => {
    expect(reasonLabel("filled")).toBe("Job is already filled");
    expect(reasonLabel("x")).toBe("x");
  });
  it("shows Admin → Reports in the menu", () => {
    expect(UPCOMING_PATHS.has("/admin/reports")).toBe(false);
  });
});
