import { describe, expect, it } from "vitest";
import { PUBLIC_COMPANY_COLS, PUBLIC_JOB_COLS } from "./jobs";
import { RESUME_LINK_SECONDS } from "./storage";

const cols = (s: string) => s.split(",").map((c) => c.trim());

describe("public column lists", () => {
  it("never request companies.owner_id", () => expect(cols(PUBLIC_COMPANY_COLS)).not.toContain("owner_id"));
  it("never request jobs.created_by", () => expect(cols(PUBLIC_JOB_COLS)).not.toContain("created_by"));
  it("never use *", () => expect(`${PUBLIC_COMPANY_COLS},${PUBLIC_JOB_COLS}`).not.toContain("*"));
  it("companies list matches the approved columns", () =>
    expect(cols(PUBLIC_COMPANY_COLS)).toEqual(["id", "name", "slug", "account_type", "logo_url", "about", "website", "city", "state", "is_demo", "created_at"]));
});

describe("resume links", () => {
  it("expire after 60 seconds", () => expect(RESUME_LINK_SECONDS).toBe(60));
});
