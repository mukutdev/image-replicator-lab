import { describe, expect, it } from "vitest";
import { employerName, jobEmployer } from "@/lib/job-employer";

const company = { name: "Acme Bakery", slug: "acme-bakery", logo_url: "https://x/logo.png", website: "https://acme.test" };

describe("job employer label", () => {
  it("shows employer_label instead of the company and never links it", () => {
    expect(jobEmployer({ employer_label: "Private employer", company })).toEqual({ name: "Private employer", slug: null, logoUrl: null, website: null, labeled: true });
  });
  it("falls back to the company when the label is empty", () => {
    expect(jobEmployer({ employer_label: null, company }).name).toBe("Acme Bakery");
    expect(jobEmployer({ employer_label: "  ", company }).slug).toBe("acme-bakery");
    expect(employerName({ company: null })).toBe("Employer");
  });
});
