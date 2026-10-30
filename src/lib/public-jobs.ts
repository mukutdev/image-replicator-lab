import type { PostType, SalaryPeriod } from "@/lib/db/types";

export const EMPLOYMENT_LABEL: Record<string, string> = {
  full_time: "Full-time", part_time: "Part-time", temporary: "Temporary", contract: "Contract", internship: "Internship",
};
export const ARRANGEMENT_LABEL: Record<string, string> = { on_site: "On-site", hybrid: "Hybrid", remote: "Remote" };
/** Filter panel uses "onsite"; the database uses "on_site". */
export const toDbArrangement = (v: string) => (v === "onsite" ? "on_site" : v);

type SalaryJob = { salary_min: number | null; salary_max: number | null; salary_period: SalaryPeriod | null; hide_salary: boolean; post_type: PostType };

/** Salary is hidden only when a paid post asked to hide it. Free posts always show it. */
export function salaryVisible(j: SalaryJob) {
  return !(j.hide_salary && j.post_type !== "free") && (j.salary_min != null || j.salary_max != null);
}

const PER: Record<SalaryPeriod, string> = { hour: "/hr", day: "/day", week: "/wk", month: "/mo", year: "/yr" };
const money = (n: number, period: SalaryPeriod | null) =>
  period === "year" && n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export function formatDbSalary(j: SalaryJob): string | null {
  if (!salaryVisible(j)) return null;
  const per = j.salary_period ? (j.salary_period === "year" ? "" : PER[j.salary_period]) : "";
  const { salary_min: lo, salary_max: hi } = j;
  if (lo != null && hi != null) return lo === hi ? `${money(lo, j.salary_period)}${per}` : `${money(lo, j.salary_period)} – ${money(hi, j.salary_period)}${per}`;
  return `${lo != null ? "From " + money(lo, j.salary_period) : "Up to " + money(hi!, j.salary_period)}${per}`;
}

export function postedAgo(iso: string | null, now = Date.now()) {
  if (!iso) return "";
  const d = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86_400_000));
  if (d === 0) return "Posted today";
  return d < 7 ? `Posted ${d}d ago` : `Posted ${Math.round(d / 7)}w ago`;
}

export const SAMPLE_CLOSED = "Sample listing, applications closed";
