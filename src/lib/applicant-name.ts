import { displayName } from "@/lib/display-name";

/** Employer-only identity fallback; never turn a placeholder into initials. */
export function applicantName(name: string | null | undefined): string {
  const value = displayName(name, "Applicant");
  return ["name not added", "job seeker", "applicant"].includes(value.toLowerCase()) ? "Applicant" : value;
}