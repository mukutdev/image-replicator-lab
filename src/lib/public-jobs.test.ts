import { describe, expect, it } from "vitest";
import { formatDbSalary, salaryVisible } from "./public-jobs";

const base = { salary_min: 48000, salary_max: 60000, salary_period: "year" as const, hide_salary: false, post_type: "standard" as const };

describe("salary visibility", () => {
  it("hides salary on a paid post that asked to hide it", () => {
    expect(salaryVisible({ ...base, hide_salary: true })).toBe(false);
  });
  it("always shows salary on a free post, even if hide is set", () => {
    expect(salaryVisible({ ...base, post_type: "free", hide_salary: true })).toBe(true);
  });
  it("formats a yearly range", () => {
    expect(formatDbSalary(base)).toBe("$48K – $60K");
  });
});
