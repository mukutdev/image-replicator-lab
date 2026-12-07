import { describe, expect, it } from "vitest";
import { creditBlocked, creditExplainer, creditHistoryCsv, creditLow, creditUsedFor, creditWhat, creditWhatFull, customCreditError, customCreditHint, interviewEstimate, limitCents, signedCents, spendingByJob } from "./credits";

describe("interview credit", () => {
  it("builds the explainer from server numbers", () => {
    expect(creditExplainer({ included_per_post: 30, price_voice_cents: 50, price_video_cents: 100 })).toBe("Each paid post includes 30 voice or video interviews. After that, each interview uses $0.50 (voice) or $1 (video) from this credit.");
  });
  it("labels history kinds", () => {
    expect(creditWhat({ kind: "topup", note: null })).toBe("Credit added");
    expect(creditWhat({ kind: "usage", note: "Voice interview" })).toBe("Voice interview");
    expect(creditWhat({ kind: "adjustment", note: "Goodwill" })).toBe("Adjustment: Goodwill");
    expect(creditWhat({ kind: "adjustment", note: "Welcome credit" })).toBe("Welcome credit (free)");
    expect(creditWhat({ kind: "refund", note: "x" })).toBe("Refund");
  });
  it("signs amounts", () => { expect(signedCents(2500)).toBe("+$25.00"); expect(signedCents(-50)).toBe("−$0.50"); });
  it("converts the limit to cents", () => { expect(limitCents("12.345")).toBe(1235); expect(limitCents("")).toBeNull(); });
  it("blocks only when allowance used and balance below voice price", () => {
    expect(creditBlocked({ used: 30, allowance: 30, balance_cents: 40, price_voice_cents: 50 })).toBe(true);
    expect(creditBlocked({ used: 30, allowance: 30, balance_cents: 50, price_voice_cents: 50 })).toBe(false);
    expect(creditBlocked({ used: 29, allowance: 30, balance_cents: 0, price_voice_cents: 50 })).toBe(false);
  });
  it("builds the custom amount hint from server min/max", () => {
    expect(customCreditHint({ custom_min_cents: 1000, custom_max_cents: 100000 })).toBe("Enter $10 to $1,000");
  });
  it("validates the custom amount as whole dollars within server range", () => {
    const range = { custom_min_cents: 1000, custom_max_cents: 100000 };
    expect(customCreditError("", range)).toBeNull();
    expect(customCreditError("25", range)).toBeNull();
    expect(customCreditError("10", range)).toBeNull();
    expect(customCreditError("1000", range)).toBeNull();
    expect(customCreditError("9", range)).toBe("Enter $10 to $1,000");
    expect(customCreditError("1001", range)).toBe("Enter $10 to $1,000");
    expect(customCreditError("10.5", range)).toBe("Enter $10 to $1,000");
    expect(customCreditError("abc", range)).toBe("Enter $10 to $1,000");
  });
  it("estimates interviews from server prices, rounded down", () => {
    expect(interviewEstimate(2500, { price_voice_cents: 50, price_video_cents: 100 })).toBe("≈ 50 voice or 25 video interviews");
    expect(interviewEstimate(1999, { price_voice_cents: 50, price_video_cents: 100 })).toBe("≈ 39 voice or 19 video interviews");
    expect(interviewEstimate(40, { price_voice_cents: 50, price_video_cents: 100 })).toBeNull();
  });
  it("labels the Used for cell without bare dashes", () => {
    expect(creditUsedFor({ kind: "usage", job_id: "j1", job_title: "Bookkeeper", stripe_session_id: null, candidate_name: "Sarah K" })).toEqual({ label: "Sarah K · Bookkeeper", jobId: "j1", sessionId: null });
    expect(creditUsedFor({ kind: "usage", job_id: "j1", job_title: "Bookkeeper", stripe_session_id: null, candidate_name: null })).toEqual({ label: "Bookkeeper", jobId: "j1", sessionId: null });
    expect(creditUsedFor({ kind: "topup", job_id: null, job_title: null, stripe_session_id: "cs_1", candidate_name: null })).toEqual({ label: "Card payment", jobId: null, sessionId: "cs_1" });
    expect(creditUsedFor({ kind: "topup", job_id: null, job_title: null, stripe_session_id: null, candidate_name: null })).toEqual({ label: "Card payment", jobId: null, sessionId: null });
    expect(creditUsedFor({ kind: "adjustment", job_id: null, job_title: null, stripe_session_id: null, candidate_name: null })).toEqual({ label: "By JobsAnytime support", jobId: null, sessionId: null });
    expect(creditUsedFor({ kind: "adjustment", note: "Welcome credit", job_id: null, job_title: null, stripe_session_id: null, candidate_name: null })).toEqual({ label: "Free from JobsAnytime", jobId: null, sessionId: null });
    expect(creditUsedFor({ kind: "other", job_id: null, job_title: null, stripe_session_id: null, candidate_name: null })).toEqual({ label: "Account credit", jobId: null, sessionId: null });
  });
  it("labels usage What from media", () => {
    expect(creditWhatFull({ kind: "usage", note: null, media: "voice" })).toBe("Voice interview");
    expect(creditWhatFull({ kind: "usage", note: null, media: "video" })).toBe("Video interview");
    expect(creditWhatFull({ kind: "usage", note: "Voice interview", media: null })).toBe("Voice interview");
  });
  it("flags low credit only when the alert is on and balance is under it", () => {
    expect(creditLow({ balance_cents: 400, low_alert_cents: 500 })).toBe(true);
    expect(creditLow({ balance_cents: 500, low_alert_cents: 500 })).toBe(false);
    expect(creditLow({ balance_cents: 0, low_alert_cents: 0 })).toBe(false);
  });
  it("sorts spending by amount, highest first", () => {
    const byJob = [
      { job_id: "a", job_title: "A", voice: 1, video: 0, spent_cents: 50, last_at: null },
      { job_id: "b", job_title: "B", voice: 0, video: 3, spent_cents: 300, last_at: null },
    ];
    expect(spendingByJob({ spending: { added_total_cents: 0, spent_total_cents: 350, spent_30d_cents: 0, interviews_paid: 4, by_job: byJob } }).map(j => j.job_id)).toEqual(["b", "a"]);
  });
  it("builds a CSV with headers and escaped rows", () => {
    const csv = creditHistoryCsv([
      { id: "1", created_at: "2026-11-01", kind: "topup", amount_cents: 2500, note: null, job_id: null, job_title: null, stripe_session_id: "cs_1", candidate_name: null, media: null, balance_after_cents: 2500 },
      { id: "2", created_at: "2026-11-02", kind: "usage", amount_cents: -50, note: null, job_id: "j1", job_title: 'He said "hi"', stripe_session_id: null, candidate_name: "Sarah K", media: "voice", balance_after_cents: 2450 },
    ]);
    const lines = csv.split("\n");
    expect(lines[0]).toBe('"Date","What","Used for","Amount","Balance after"');
    expect(lines[1]).toBe('"2026-11-01","Credit added","Card payment","+$25.00","$25.00"');
    expect(lines[2]).toBe('"2026-11-02","Voice interview","Sarah K · He said ""hi""","−$0.50","$24.50"');
  });
});
