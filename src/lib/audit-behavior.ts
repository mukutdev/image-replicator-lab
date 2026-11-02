import type { ApplicationStatus } from "@/lib/db/types";

export function applicantCounts(rows: { job_id: string; status: ApplicationStatus }[], job?: string) {
  const scoped = job ? rows.filter((row) => row.job_id === job) : rows;
  return { all: scoped.length, ...Object.fromEntries(["applied", "reviewed", "interview", "hired", "not_a_fit"].map(status => [status, scoped.filter(row => row.status === status).length])) } as Record<string, number>;
}

export function alertDestination(roles: readonly string[] = []) {
  return roles.includes("candidate") ? { to: "/candidate/alerts" as const } : { to: "/jobs" as const, search: { alert: true } };
}

export function jobCount(count: number | undefined) {
  return count === undefined ? "— jobs" : `${count} ${count === 1 ? "job" : "jobs"}`;
}