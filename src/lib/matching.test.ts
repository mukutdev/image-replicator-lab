import { describe, expect, it } from "vitest";
import { AI_SEARCH_MIN_CHARS, aiSearchBody, INVITE_MESSAGE_MAX, INVITE_STATUS_LABEL, newInviteCount, SEARCH_PAGE_SIZE, SEEKER_MATCHES_LIMIT, seekerMatchSchema, type JobInvite } from "./matching";

const invite = (status: JobInvite["status"]): JobInvite => ({
  id: crypto.randomUUID(),
  status,
  message: null,
  created_at: new Date().toISOString(),
  job_id: crypto.randomUUID(),
  job_title: "Bookkeeper",
  job_slug: "bookkeeper",
  job_status: "active",
  company_name: "Acme",
  city: "Brooklyn",
  state: "NY",
});

describe("matching constants", () => {
  it("caps invite messages at 500 chars", () => {
    expect(INVITE_MESSAGE_MAX).toBe(500);
  });

  it("pages candidate search by 20", () => {
    expect(SEARCH_PAGE_SIZE).toBe(20);
  });
});

describe("newInviteCount", () => {
  it("counts only sent invites", () => {
    const invites = [invite("sent"), invite("sent"), invite("applied"), invite("declined")];
    expect(newInviteCount(invites)).toBe(2);
  });

  it("returns 0 for an empty list", () => {
    expect(newInviteCount([])).toBe(0);
  });
});

describe("INVITE_STATUS_LABEL", () => {
  it("labels sent invites as New", () => {
    expect(INVITE_STATUS_LABEL.sent).toBe("New");
    expect(INVITE_STATUS_LABEL.applied).toBe("Applied");
    expect(INVITE_STATUS_LABEL.declined).toBe("Declined");
  });
});

describe("seekerMatchSchema", () => {
  const row = {
    id: "j1",
    title: "Office Assistant",
    slug: "office-assistant",
    company: "Protogon",
    city: "Brooklyn",
    state: "NY",
    work_arrangement: "on_site",
    employment_type: "full_time",
    post_type: "featured",
    published_at: "2026-11-01T00:00:00Z",
    salary_min: 60000,
    salary_max: 70000,
    salary_period: "year",
    hide_salary: false,
    tier: "good",
    reasons: ["Skills match", "Near you"],
    saved: true,
  };

  it("parses a full match row", () => {
    const parsed = seekerMatchSchema.parse(row);
    expect(parsed.tier).toBe("good");
    expect(parsed.reasons).toHaveLength(2);
    expect(parsed.saved).toBe(true);
  });

  it("accepts a null tier and defaults reasons/saved", () => {
    const parsed = seekerMatchSchema.parse({ ...row, tier: null, reasons: undefined, saved: undefined });
    expect(parsed.tier).toBeNull();
    expect(parsed.reasons).toEqual([]);
    expect(parsed.saved).toBe(false);
  });

  it("accepts a company object and rejects numeric scores", () => {
    expect(seekerMatchSchema.parse({ ...row, company: { name: "Acme" } }).company).toBe("Acme");
    expect("score" in seekerMatchSchema.shape).toBe(false);
  });
});

describe("aiSearchBody", () => {
  it("builds the candidate-search body with nulls for missing filters", () => {
    expect(aiSearchBody({ q: "bookkeeper who knows QuickBooks" })).toEqual({
      q: "bookkeeper who knows QuickBooks",
      market_slug: null,
      category_slug: null,
      min_years: null,
      limit: SEARCH_PAGE_SIZE,
      offset: 0,
    });
  });

  it("passes filters and paging through", () => {
    expect(aiSearchBody({ q: "react developer", marketSlug: "brooklyn", categorySlug: "tech", minYears: 3, offset: 20 })).toEqual({
      q: "react developer",
      market_slug: "brooklyn",
      category_slug: "tech",
      min_years: 3,
      limit: 20,
      offset: 20,
    });
  });

  it("uses 2 characters as the AI search threshold and 20 as the seeker match limit", () => {
    expect(AI_SEARCH_MIN_CHARS).toBe(2);
    expect(SEEKER_MATCHES_LIMIT).toBe(20);
  });
});

import { searchContactAction } from "./matching";
describe("searchContactAction", () => {
  it("shows Message when can_contact_candidates is true", () => {
    expect(searchContactAction({ applied: false, invited: false }, true)).toBe("message");
  });
  it("keeps contact unavailable if the server revokes permission", () => {
    expect(searchContactAction({ applied: false, invited: false }, false)).toBe("unavailable");
  });
  it("always allows messaging applicants and invitees", () => {
    expect(searchContactAction({ applied: true }, false)).toBe("message");
    expect(searchContactAction({ invited: true }, false)).toBe("message");
    expect(searchContactAction({}, false, true)).toBe("message");
  });
});
