import { describe, expect, it } from "vitest";
import { buildJobPostingJsonLd } from "./job-jsonld";
import type { PublicJobDetail } from "@/lib/db/jobs";

const base = {
  id: "job-1",
  company_id: "co-1",
  title: "Warehouse Associate",
  slug: "warehouse-associate",
  description: "<p>Pick and pack orders.</p>",
  category_slug: "warehouse-manufacturing",
  subcategory_slug: null,
  employment_type: "full_time",
  work_arrangement: "on_site",
  address: "12 Main St",
  city: "Monsey",
  state: "NY",
  zip: "10952",
  market_slug: "monsey-ny",
  salary_min: 20,
  salary_max: 24,
  salary_period: "hour",
  hide_salary: false,
  post_type: "free",
  status: "active",
  published_at: "2026-10-01T12:00:00Z",
  expires_at: "2026-11-01T00:00:00Z",
  is_demo: false,
  created_at: "2026-10-01T12:00:00Z",
  company: { id: "co-1", name: "Monsey Provisions", slug: "monsey-provisions", account_type: "company", logo_url: "https://cdn.example.com/logo.png", about: null, website: "https://monseyprovisions.example.com", city: "Monsey", state: "NY", is_demo: false, created_at: "2026-01-01T00:00:00Z" },
} as unknown as PublicJobDetail;

describe("buildJobPostingJsonLd", () => {
  it("builds a complete JobPosting for a live job", () => {
    const j = buildJobPostingJsonLd(base)!;
    expect(j["@type"]).toBe("JobPosting");
    expect(j["title"]).toBe("Warehouse Associate");
    expect(j["datePosted"]).toBe("2026-10-01T12:00:00Z");
    expect(j["validThrough"]).toBe("2026-11-01T00:00:00Z");
    expect(j["employmentType"]).toBe("FULL_TIME");
    expect(j["directApply"]).toBe(true);
    expect(j["identifier"]).toEqual({ "@type": "PropertyValue", name: "JobsAnytime", value: "job-1" });
    const org = j["hiringOrganization"] as Record<string, unknown>;
    expect(org["name"]).toBe("Monsey Provisions");
    expect(org["sameAs"]).toBe("https://monseyprovisions.example.com");
    expect(org["logo"]).toBe("https://cdn.example.com/logo.png");
    const addr = (j["jobLocation"] as { address: Record<string, unknown> }).address;
    expect(addr).toMatchObject({ streetAddress: "12 Main St", addressLocality: "Monsey", addressRegion: "NY", postalCode: "10952", addressCountry: "US" });
    const salary = j["baseSalary"] as { currency: string; value: Record<string, unknown> };
    expect(salary.currency).toBe("USD");
    expect(salary.value).toMatchObject({ minValue: 20, maxValue: 24, unitText: "HOUR" });
  });

  it("maps every employment type", () => {
    const cases: [string, string][] = [["full_time", "FULL_TIME"], ["part_time", "PART_TIME"], ["contract", "CONTRACTOR"], ["temporary", "TEMPORARY"], ["internship", "INTERN"]];
    for (const [db, g] of cases) {
      expect(buildJobPostingJsonLd({ ...base, employment_type: db } as PublicJobDetail)!["employmentType"]).toBe(g);
    }
  });

  it("adds TELECOMMUTE and USA applicant location for remote jobs", () => {
    const j = buildJobPostingJsonLd({ ...base, work_arrangement: "remote" } as PublicJobDetail)!;
    expect(j["jobLocationType"]).toBe("TELECOMMUTE");
    expect(j["applicantLocationRequirements"]).toEqual({ "@type": "Country", name: "USA" });
  });

  it("omits baseSalary when the salary is hidden on a paid post", () => {
    const j = buildJobPostingJsonLd({ ...base, hide_salary: true, post_type: "standard" } as PublicJobDetail)!;
    expect(j["baseSalary"]).toBeUndefined();
  });

  it("returns null for sample jobs and non-live jobs", () => {
    expect(buildJobPostingJsonLd({ ...base, is_demo: true } as PublicJobDetail)).toBeNull();
    for (const status of ["closed", "expired", "paused", "draft", "rejected", "pending_approval"]) {
      expect(buildJobPostingJsonLd({ ...base, status } as PublicJobDetail)).toBeNull();
    }
  });
});
