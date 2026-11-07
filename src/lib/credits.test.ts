import { describe, expect, it } from "vitest";
import { creditBlocked, creditExplainer, creditUsedFor, creditWhat, customCreditError, customCreditHint, interviewEstimate, limitCents, signedCents } from "./credits";

describe("interview credit", () => {
  it("builds the explainer from server numbers", () => {
    expect(creditExplainer({ included_per_post: 30, price_voice_cents: 50, price_video_cents: 100 })).toBe("Each paid post includes 30 voice or video interviews. After that, each interview uses $0.50 (voice) or $1 (video) from this credit.");
  });
  it("labels history kinds", () => {
    expect(creditWhat({ kind: "topup", note: null })).toBe("Credit added");
    expect(creditWhat({ kind: "usage", note: "Voice interview" })).toBe("Voice interview");
    expect(creditWhat({ kind: "adjustment", note: "Goodwill" })).toBe("Adjustment: Goodwill");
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
    expect(creditUsedFor({ kind: "usage", job_id: "j1", job_title: "Bookkeeper", stripe_session_id: null })).toEqual({ label: "Bookkeeper", jobId: "j1", sessionId: null });
    expect(creditUsedFor({ kind: "topup", job_id: null, job_title: null, stripe_session_id: "cs_1" })).toEqual({ label: "Card payment", jobId: null, sessionId: "cs_1" });
    expect(creditUsedFor({ kind: "topup", job_id: null, job_title: null, stripe_session_id: null })).toEqual({ label: "Card payment", jobId: null, sessionId: null });
    expect(creditUsedFor({ kind: "adjustment", job_id: null, job_title: null, stripe_session_id: null })).toEqual({ label: "By JobsAnytime support", jobId: null, sessionId: null });
    expect(creditUsedFor({ kind: "other", job_id: null, job_title: null, stripe_session_id: null })).toEqual({ label: "Account credit", jobId: null, sessionId: null });
  });
});
