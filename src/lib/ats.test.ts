import { describe, expect, it } from "vitest";
import { atsChip, latestByApplication, sendToast } from "./ats";

describe("ATS rules", () => {
  it("0 sent means already waiting", () => expect(sendToast(0, "crelate")).toBe("Already waiting to be sent"));
  it("names the provider", () => expect(sendToast(3, "recruiterflow")).toBe("Sending 3 to Recruiterflow"));
  it("chips by status", () => {
    expect(atsChip({ status: "sent", last_error: null })?.label).toBe("In ATS");
    expect(atsChip({ status: "queued", last_error: null })?.label).toBe("Sending…");
    expect(atsChip({ status: "failed", last_error: "Bad key" })).toEqual({ label: "ATS failed", tone: "fail", tip: "Bad key" });
    expect(atsChip({ status: "held", last_error: "Job closed" })).toEqual({ label: "Waiting · ATS job closed", tone: "wait", tip: "Job closed" });
  });
  it("keeps the newest row per applicant", () => {
    const base = { id: "", applicant_name: "", job_title: "", source: "auto", attempts: 1, last_error: null, warning: null, sent_at: null };
    const m = latestByApplication([{ ...base, application_id: "a", status: "failed", created_at: "2026-01-01" }, { ...base, application_id: "a", status: "sent", created_at: "2026-01-02" }]);
    expect(m.get("a")?.status).toBe("sent");
  });
});
