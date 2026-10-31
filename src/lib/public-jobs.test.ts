import { describe, expect, it } from "vitest";
import { formatSalary, salaryVisible, homeJobOrder, realJobsFirst } from "./public-jobs";

const base = { salary_min: 48000, salary_max: 60000, salary_period: "year" as const, hide_salary: false, post_type: "standard" as const };

describe("sample ordering", () => {
  it("places real jobs before sample jobs in public lists", () => {
    expect([{ id: "sample", is_demo: true }, { id: "real", is_demo: false }].sort(realJobsFirst).map(j => j.id)).toEqual(["real", "sample"]);
  });
  it("places real jobs before featured samples on Home, retaining featured priority within each group", () => {
    const jobs = [
      { id: "sample-featured", is_demo: true, post_type: "featured" },
      { id: "real-standard", is_demo: false, post_type: "standard" },
      { id: "real-featured", is_demo: false, post_type: "featured" },
    ];
    expect(jobs.sort(homeJobOrder).map(j => j.id)).toEqual(["real-featured", "real-standard", "sample-featured"]);
  });
});

describe("salary visibility", () => {
  it("hides salary on a paid post that asked to hide it", () => {
    expect(salaryVisible({ ...base, hide_salary: true })).toBe(false);
  });
  it("always shows salary on a free post, even if hide is set", () => {
    expect(salaryVisible({ ...base, post_type: "free", hide_salary: true })).toBe(true);
  });
  it("formats a yearly range", () => {
    expect(formatSalary(base)).toBe("$48K – $60K / year");
  });
  it("formats an hourly range", () => {
    expect(formatSalary({ ...base, salary_min: 20, salary_max: 24, salary_period: "hour" })).toBe("$20 – $24 / hour");
  });
  it("formats day, week and month", () => {
    expect(formatSalary({ ...base, salary_min: 150, salary_max: 200, salary_period: "day" })).toBe("$150 – $200 / day");
    expect(formatSalary({ ...base, salary_min: 900, salary_max: 1100, salary_period: "week" })).toBe("$900 – $1,100 / week");
    expect(formatSalary({ ...base, salary_min: 4000, salary_max: 5000, salary_period: "month" })).toBe("$4,000 – $5,000 / month");
  });
  it("only a minimum reads From", () => {
    expect(formatSalary({ ...base, salary_min: 20, salary_max: null, salary_period: "hour" })).toBe("From $20 / hour");
  });
  it("hidden salary on a paid post", () => {
    expect(formatSalary({ ...base, hide_salary: true })).toBe("Salary not disclosed");
  });
});
