import { describe, expect, it, vi } from "vitest";
import { canonicalUrl, SITE_URL } from "./site";
describe("canonical site URLs", () => {
  it("defaults canonical URLs to the staging address", async () => {
    vi.stubEnv("VITE_SITE_URL", "");
    vi.resetModules();
    try {
      const site = await import("./site");
      expect(site.SITE_URL).toBe("https://staging.jobsanytime.net");
      expect(site.canonicalUrl("/jobs/?q=sales")).toBe("https://staging.jobsanytime.net/jobs");
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
  it("retains VITE_SITE_URL overrides and removes their trailing slash", async () => {
    vi.stubEnv("VITE_SITE_URL", "https://override.example/");
    vi.resetModules();
    try {
      const site = await import("./site");
      expect(site.canonicalUrl("/help")).toBe("https://override.example/help");
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
  it("strips query strings and trailing slashes", () => expect(canonicalUrl("/jobs/?category=sales")).toBe(`${SITE_URL}/jobs`));
  it("strips hashes", () => expect(canonicalUrl("/help/#payments")).toBe(`${SITE_URL}/help`));
  it("keeps the root clean", () => expect(canonicalUrl("/?q=hello")).toBe(SITE_URL));
});