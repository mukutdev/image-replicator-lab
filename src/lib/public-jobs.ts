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

export const SALARY_HIDDEN = "Salary not disclosed";
const money = (n: number, period: SalaryPeriod | null) =>
  period === "year" && n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** One shared salary formatter: "$20 – $24 / hour", "$48K – $60K / year", "From $20 / hour", "Salary not disclosed". Null when no salary. */
export function formatSalary(j: SalaryJob): string | null {
  if (j.hide_salary && j.post_type !== "free") return SALARY_HIDDEN;
  const { salary_min: lo, salary_max: hi } = j;
  if (lo == null && hi == null) return null;
  const p = j.salary_period ?? "year";
  const per = ` / ${p}`;
  const m = (n: number) => money(n, p);
  if (lo != null && hi != null) return lo === hi ? `${m(lo)}${per}` : `${m(lo)} – ${m(hi)}${per}`;
  return lo != null ? `From ${m(lo)}${per}` : `Up to ${m(hi!)}${per}`;
}
/** @deprecated use formatSalary */
export const formatDbSalary = formatSalary;

export function postedAgo(iso: string | null, now = Date.now()) {
  if (!iso) return "";
  const d = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86_400_000));
  if (d === 0) return "Posted today";
  return d < 7 ? `Posted ${d}d ago` : `Posted ${Math.round(d / 7)}w ago`;
}

export const SAMPLE_CLOSED = "Sample listing – applications closed";

/** Real listings always precede sample listings, regardless of featured status. */
export function realJobsFirst(a: { is_demo?: boolean | null }, b: { is_demo?: boolean | null }) {
  return Number(a.is_demo === true) - Number(b.is_demo === true);
}

export type PublicSort = "newest" | "featured" | "pay";
type OrderedJob = { is_demo?: boolean | null; post_type: string; published_at?: string | null; created_at?: string | null };
export function newestJobOrder(a: OrderedJob, b: OrderedJob) {
  return Date.parse(b.published_at ?? b.created_at ?? "1970-01-01") - Date.parse(a.published_at ?? a.created_at ?? "1970-01-01");
}
export function homeJobOrder(a: OrderedJob, b: OrderedJob) {
  return realJobsFirst(a, b) || Number(b.post_type === "featured") - Number(a.post_type === "featured") || newestJobOrder(a, b);
}
/** Compare disclosed pay on an annual-equivalent basis; hidden/missing last. */
export function annualPay(j: SalaryJob): number {
  if (!salaryVisible(j)) return -1;
  const factors = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };
  return (j.salary_max ?? j.salary_min ?? 0) * factors[j.salary_period ?? "year"];
}
