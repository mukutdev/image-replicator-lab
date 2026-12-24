import type { PostType, SalaryPeriod } from "@/lib/db/types";
import { markets } from "@/mocks/markets";

export const EMPLOYMENT_LABEL: Record<string, string> = {
  full_time: "Full-time", part_time: "Part-time", temporary: "Temporary", contract: "Contract", internship: "Internship",
};
export const ARRANGEMENT_LABEL: Record<string, string> = { on_site: "On-site", hybrid: "Hybrid", remote: "Remote" };

/** Cards and filters share the configured market label (for example Williamsburg, Brooklyn). */
/**
 * One location for a job everywhere (cards, job page, emails) — Aron C17.
 * The job's own town wins ("Brooklyn, NY", "Ramsey, NJ"); the area name is used only when it is that same town
 * ("Williamsburg" -> "Williamsburg, Brooklyn"). Areas still drive filters, never relabel a job. Always "City, ST" with a space.
 */
export function jobLocationName(job: { city?: string | null | undefined; state?: string | null | undefined; market_slug?: string | null | undefined }) {
  const city = (job.city ?? "").replace(/\s*,\s*/g, ", ").replace(/\s+/g, " ").trim();
  const state = (job.state ?? "").trim();
  const market = job.market_slug ? markets.find(m => m.slug === job.market_slug) : undefined;
  if (!city) return market?.name ?? state;
  if (market && !city.includes("&") && market.city.toLowerCase() === (city.split(",")[0] ?? "").trim().toLowerCase()) return market.name;
  // "Crown Heights, Brooklyn" already names its borough; don't add the state twice.
  // Several towns ("Lakewood, Brooklyn & Monsey", "Cedarhurst & Lakewood", Dec 24) also show as-is.
  return /[,&]/.test(city) || !state ? city : `${city}, ${state}`;
}
/** Filter panel uses "onsite"; the database uses "on_site". */
export const toDbArrangement = (v: string) => (v === "onsite" ? "on_site" : v);

type SalaryJob = { salary_min: number | null; salary_max: number | null; salary_period: SalaryPeriod | null; hide_salary: boolean; post_type: PostType; commission_only?: boolean | null };

/** Salary is hidden only when a paid post asked to hide it. Free posts always show it. */
export function salaryVisible(j: SalaryJob) {
  if (j.commission_only) return true;
  return !(j.hide_salary && j.post_type !== "free") && ((j.salary_min ?? 0) > 0 || (j.salary_max ?? 0) > 0);
}

export const SALARY_HIDDEN = "Salary not disclosed";
export const COMMISSION_ONLY = "Commission only";
const money = (n: number, period: SalaryPeriod | null) =>
  period === "year" && n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** One shared salary formatter: "$20 – $24 / hour", "$48K – $60K / year", "From $20 / hour", "Salary not disclosed". Null when no salary. */
export function formatSalary(j: SalaryJob): string | null {
  if (j.commission_only) return COMMISSION_ONLY; // Aron Dec 5: never "$0 – $X" for commission jobs
  if (j.hide_salary && j.post_type !== "free") return SALARY_HIDDEN;
  // Walkthrough Dec 3: a 0 minimum reads as "unpaid" ("$0 – $400K"); treat 0 as "no minimum given".
  const lo = j.salary_min && j.salary_min > 0 ? j.salary_min : null;
  const hi = j.salary_max && j.salary_max > 0 ? j.salary_max : null;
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

/** "relevance" is used only with a keyword: title matches, then description-only matches, newest within each. */
export type PublicSort = "newest" | "featured" | "pay" | "relevance";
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

const STOP_WORDS = new Set(["a", "an", "and", "or", "the", "of", "in", "at", "for", "to", "job", "jobs"]);
/** Lower-case keyword words, without filler words or one-letter fragments. */
export function searchWords(q: string): string[] {
  return q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}
/** Rough word stem so "bookkeeper" also finds "Bookkeeping" and "drivers" finds "Driver". */
const stem = (w: string) => (w.length > 5 ? w.replace(/(ing|ers|er|es|s)$/, "") : w.replace(/s$/, ""));
/** 0 = every keyword in the title, 1 = some keywords in the title, 2 = description-only match. */
export function titleMatchRank(title: string, q: string): 0 | 1 | 2 {
  const words = searchWords(q);
  if (!words.length) return 2;
  const t = title.toLowerCase();
  const hits = words.filter((w) => t.includes(stem(w))).length;
  return hits === words.length ? 0 : hits > 0 ? 1 : 2;
}
/** Keyword search order: title matches first, then jobs whose field (category) names the keyword, then description-only
 *  matches, newest within each. Featured is not pinned. Walkthrough Dec 3: "office" put Loan Originator next to Office Manager. */
export function relevanceJobOrder(q: string, categoryName?: (slug: string) => string | undefined) {
  const words = searchWords(q).map(stem);
  const rank = (j: OrderedJob & { title: string; category_slug?: string | null }) => {
    const r = titleMatchRank(j.title, q);
    if (r < 2 || !categoryName || !j.category_slug) return r;
    const name = (categoryName(j.category_slug) ?? "").toLowerCase();
    return words.length && words.some((w) => name.includes(w)) ? 1.5 : 2;
  };
  return (a: OrderedJob & { title: string; category_slug?: string | null }, b: OrderedJob & { title: string; category_slug?: string | null }) =>
    rank(a) - rank(b) || newestJobOrder(a, b);
}
