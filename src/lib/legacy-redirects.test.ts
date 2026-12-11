import { describe, expect, it } from "vitest";
import { legacyRedirect } from "./legacy-redirects";

describe("legacyRedirect (old WordPress addresses)", () => {
  it("maps old pages with or without the trailing slash", () => {
    expect(legacyRedirect("/all/")).toBe("/jobs");
    expect(legacyRedirect("/submit-your-job")).toBe("/post-a-job");
    expect(legacyRedirect("/Membership-Account/membership-orders/")).toBe("/employer/billing");
  });
  it("leaves new pages alone", () => {
    expect(legacyRedirect("/")).toBeNull();
    expect(legacyRedirect("/jobs/bookkeeper-lakewood")).toBeNull();
    expect(legacyRedirect("/login")).toBeNull();
  });
});
