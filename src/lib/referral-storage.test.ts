import { beforeEach, describe, expect, it, vi } from "vitest";
import { bonusError, readReferral, referralLink, REFERRAL_MAX_AGE, removeReferral, saveReferral, validPaidDate, validReferralCode } from "./referral-storage";
import { SITE_URL } from "@/config/site";
describe("referral rules", () => {
  const values = new Map<string, string>();
  beforeEach(() => { values.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k) }); });
  it("accepts only 6–16 alphanumeric characters", () => { expect(validReferralCode("abc123")).toBe(true); expect(validReferralCode("A".repeat(16))).toBe(true); for (const s of ["short", "A".repeat(17), "abc-123", "<script>", null]) expect(validReferralCode(s)).toBe(false); });
  it("builds the personal job link", () => { expect(referralLink(SITE_URL, "office-manager", "ABC123")).toBe(`${SITE_URL}/jobs/office-manager?ref=ABC123`); expect(() => referralLink("https://example.org", "job", "bad")).toThrow(); });
  it("keeps referral codes for 30 days only and scopes them to the job", () => { saveReferral("job1", "ABC123", 100); expect(readReferral("job1", 100 + REFERRAL_MAX_AGE)).toBe("ABC123"); expect(readReferral("job2", 100)).toBeUndefined(); expect(readReferral("job1", 101 + REFERRAL_MAX_AGE)).toBeUndefined(); expect(values.has("ja_ref_job1")).toBe(false); });
  it("does not store invalid codes and clears successful attribution", () => { saveReferral("job", "bad"); expect(values.size).toBe(0); saveReferral("job", "ABC123"); removeReferral("job"); expect(readReferral("job")).toBeUndefined(); });
  it("survives broken or unavailable storage", () => { values.set("ja_ref_job", "bad json"); expect(readReferral("job")).toBeUndefined(); vi.stubGlobal("localStorage", { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } }); expect(() => saveReferral("job", "ABC123")).not.toThrow(); expect(readReferral("job")).toBeUndefined(); expect(() => removeReferral("job")).not.toThrow(); });
  it("validates the returned bonus minimum and permits an empty bonus", () => { expect(bonusError("", 75)).toBeUndefined(); expect(bonusError("75", 75)).toBeUndefined(); expect(bonusError("74", 75)).toBe("Minimum referral bonus is $75."); });
  it("rejects future payment dates", () => { expect(validPaidDate("2026-11-14", "2026-11-14")).toBe(true); expect(validPaidDate("2026-11-15", "2026-11-14")).toBe(false); });
});