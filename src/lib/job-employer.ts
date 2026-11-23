/** Who a job shows as its employer. jobs.employer_label (e.g. "Private employer") replaces the company everywhere. */
export type EmployerSource = {
  employer_label?: string | null | undefined;
  company?: { name: string; slug?: string | null | undefined; logo_url?: string | null | undefined; website?: string | null | undefined } | null | undefined;
};
export type JobEmployer = { name: string | null; slug: string | null; logoUrl: string | null; website: string | null; labeled: boolean };

export function jobEmployer(job: EmployerSource | null | undefined): JobEmployer {
  const label = job?.employer_label?.trim();
  // A label hides the company: no link, logo or website that could reveal it.
  if (label) return { name: label, slug: null, logoUrl: null, website: null, labeled: true };
  const c = job?.company;
  return { name: c?.name ?? null, slug: c?.slug ?? null, logoUrl: c?.logo_url ?? null, website: c?.website ?? null, labeled: false };
}

/** Display name with a fallback for jobs without a company row. */
export function employerName(job: EmployerSource | null | undefined, fallback = "Employer") {
  return jobEmployer(job).name ?? fallback;
}
