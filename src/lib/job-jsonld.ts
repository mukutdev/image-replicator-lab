import type { PublicJobDetail } from "@/lib/db/jobs";
import { salaryVisible } from "@/lib/public-jobs";
import { canonicalUrl } from "@/config/site";
import { jobEmployer } from "@/lib/job-employer";

const EMPLOYMENT_TYPE: Record<string, string> = {
  full_time: "FULL_TIME",
  part_time: "PART_TIME",
  contract: "CONTRACTOR",
  temporary: "TEMPORARY",
  internship: "INTERN",
};

const SALARY_UNIT: Record<string, string> = {
  hour: "HOUR",
  day: "DAY",
  week: "WEEK",
  month: "MONTH",
  year: "YEAR",
};

/**
 * Google Jobs structured data for a job page.
 * Returns null for sample jobs and for jobs that are not live
 * (closed / expired / paused) — those pages must not output JobPosting.
 */
export function buildJobPostingJsonLd(job: PublicJobDetail): Record<string, unknown> | null {
  if (job.is_demo || job.status !== "active") return null;

  const employer = jobEmployer(job);
  const jsonld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    url: canonicalUrl(`/jobs/${job.slug}`),
    description: job.description, // already sanitized rich HTML
    datePosted: job.published_at ?? job.created_at,
    employmentType: EMPLOYMENT_TYPE[job.employment_type] ?? "FULL_TIME",
    directApply: true,
    identifier: { "@type": "PropertyValue", name: "JobsAnytime", value: job.id },
    hiringOrganization: {
      "@type": "Organization",
      name: employer.name ?? "JobsAnytime employer",
      ...(employer.website ? { sameAs: employer.website } : {}),
      ...(employer.logoUrl ? { logo: employer.logoUrl } : {}),
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        ...(job.address ? { streetAddress: job.address } : {}),
        addressLocality: job.city,
        addressRegion: job.state,
        ...(job.zip ? { postalCode: job.zip } : {}),
        addressCountry: "US",
      },
    },
  };

  if (job.expires_at) jsonld["validThrough"] = job.expires_at;

  if (job.work_arrangement === "remote") {
    jsonld["jobLocationType"] = "TELECOMMUTE";
    jsonld["applicantLocationRequirements"] = { "@type": "Country", name: "USA" };
  }

  // Salary only when it is shown on the page (never for hidden salaries).
  if (salaryVisible(job) && job.salary_min != null && job.salary_max != null && job.salary_period) {
    jsonld["baseSalary"] = {
      "@type": "MonetaryAmount",
      currency: "USD",
      value: {
        "@type": "QuantitativeValue",
        minValue: job.salary_min,
        maxValue: job.salary_max,
        unitText: SALARY_UNIT[job.salary_period] ?? "YEAR",
      },
    };
  }

  return jsonld;
}

/** JSON for a <script type="application/ld+json"> tag; escapes < > & so text can never close the tag. */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
