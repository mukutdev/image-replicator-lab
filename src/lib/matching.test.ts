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
