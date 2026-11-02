import { describe, expect, it } from "vitest";
import { isStaleProcessing, PROCESSING_STALE_MS } from "./resume-parse";
import { candidateProfileSchema } from "./db/profiles";

describe("isStaleProcessing", () => {
  const now = Date.parse("2026-11-02T12:00:00Z");
  it("treats processing older than 3 minutes as failed", () => {
    const old = new Date(now - PROCESSING_STALE_MS - 1000).toISOString();
    expect(isStaleProcessing("processing", old, now)).toBe(true);
  });
  it("keeps fresh processing as in-progress", () => {
    const fresh = new Date(now - 60_000).toISOString();
    expect(isStaleProcessing("processing", fresh, now)).toBe(false);
  });
  it("ignores non-processing statuses and missing timestamps", () => {
    expect(isStaleProcessing("done", new Date(now - 9_999_999).toISOString(), now)).toBe(false);
    expect(isStaleProcessing("failed", null, now)).toBe(false);
    expect(isStaleProcessing("processing", null, now)).toBe(false);
  });
});

describe("candidateProfileSchema parsed-resume fields", () => {
  it("accepts a full parsed profile within limits", () => {
    const r = candidateProfileSchema.safeParse({
      summary: "A".repeat(1500),
      skills: Array.from({ length: 40 }, (_, i) => `skill-${i}`),
      job_titles: Array.from({ length: 10 }, (_, i) => `title-${i}`),
      years_experience: 7.5,
      experience: Array.from({ length: 15 }, (_, i) => ({ title: `t${i}`, company: "c", location: "l", start: "2020", end: "Present", highlights: ["a", "b", "c", "d"] })),
      education: Array.from({ length: 10 }, () => ({ school: "s", degree: "d", year: "2019" })),
      languages: ["English", "Hebrew"],
      certifications: ["CPA"],
    });
    expect(r.success).toBe(true);
  });
  it("rejects over-limit values", () => {
    expect(candidateProfileSchema.safeParse({ summary: "A".repeat(1501) }).success).toBe(false);
    expect(candidateProfileSchema.safeParse({ skills: Array.from({ length: 41 }, (_, i) => `s${i}`) }).success).toBe(false);
    expect(candidateProfileSchema.safeParse({ job_titles: Array.from({ length: 11 }, (_, i) => `t${i}`) }).success).toBe(false);
    expect(candidateProfileSchema.safeParse({ years_experience: 61 }).success).toBe(false);
    expect(candidateProfileSchema.safeParse({ years_experience: -1 }).success).toBe(false);
    expect(candidateProfileSchema.safeParse({ experience: Array.from({ length: 16 }, () => ({ title: "t", company: "c", location: "", start: "", end: "", highlights: [] })) }).success).toBe(false);
    expect(candidateProfileSchema.safeParse({ education: Array.from({ length: 11 }, () => ({ school: "s", degree: "", year: "" })) }).success).toBe(false);
    expect(candidateProfileSchema.safeParse({ languages: Array.from({ length: 11 }, (_, i) => `l${i}`) }).success).toBe(false);
    expect(candidateProfileSchema.safeParse({ certifications: Array.from({ length: 21 }, (_, i) => `c${i}`) }).success).toBe(false);
  });
  it("never accepts read-only parse fields", () => {
    const r = candidateProfileSchema.safeParse({ resume_parse_status: "done", resume_parsed_at: "2026-11-02" });
    expect(r.success).toBe(true);
    expect(r.success ? Object.keys(r.data) : []).not.toContain("resume_parse_status");
    expect(r.success ? Object.keys(r.data) : []).not.toContain("resume_parsed_at");
  });
});
