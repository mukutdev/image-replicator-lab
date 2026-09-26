import type { Job, JobType, MatchTier, WorkMode } from "./types";

export const jobTypeLabels: Record<JobType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  temporary: "Temporary",
  internship: "Internship",
};

export const workModeLabels: Record<WorkMode, string> = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};

export const matchTierLabels: Record<MatchTier, string> = {
  strong: "Strong Match",
  good: "Good Match",
  potential: "Potential Match",
};

export function formatSalary(job: Pick<Job, "salary_min" | "salary_max" | "salary_period">) {
  if (job.salary_period === "hour") {
    return `$${job.salary_min}–$${job.salary_max}/hr`;
  }
  const k = (n: number) => `$${Math.round(n / 1000)}k`;
  return `${k(job.salary_min)}–${k(job.salary_max)}/yr`;
}

export function formatCount(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}

export function formatPostedAt(iso: string) {
  const days = Math.max(
    0,
    Math.round((new Date("2026-09-26").getTime() - new Date(iso).getTime()) / 86400000),
  );
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  const weeks = Math.round(days / 7);
  return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
}
