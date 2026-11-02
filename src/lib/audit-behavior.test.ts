import { describe, expect, it } from "vitest";
import { applicantCounts, alertDestination } from "./audit-behavior";
describe("audit interaction rules", () => {
  it("counts only the selected job across status tabs", () => {
    expect(applicantCounts([{ job_id: "one", status: "applied" }, { job_id: "one", status: "hired" }, { job_id: "two", status: "applied" }], "one")).toEqual({ all: 2, applied: 1, reviewed: 0, interview: 0, hired: 1, not_a_fit: 0 });
  });
  it("sends signed-in seekers to their alerts", () => expect(alertDestination(["candidate"])).toEqual({ to: "/candidate/alerts" }));
  it("sends signed-out visitors to the jobs alert box", () => expect(alertDestination()).toEqual({ to: "/jobs", search: { alert: true } }));
});