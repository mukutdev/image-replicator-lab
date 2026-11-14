import { describe, expect, it } from "vitest";
import { canonicalUrl, SITE_URL } from "./site";
describe("canonical site URLs", () => {
  it("strips query strings and trailing slashes", () => expect(canonicalUrl("/jobs/?category=sales")).toBe(`${SITE_URL}/jobs`));
  it("strips hashes", () => expect(canonicalUrl("/help/#payments")).toBe(`${SITE_URL}/help`));
  it("keeps the root clean", () => expect(canonicalUrl("/?q=hello")).toBe(SITE_URL));
});