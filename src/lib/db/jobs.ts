import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { DbFriendlyError, JOB_HAS_APPLICANTS, unwrap } from "./errors";
import { compact, PAGE_SIZE, pageRange, type Insert, type JobStatus } from "./types";
import { annualPay, homeJobOrder, newestJobOrder, type PublicSort } from "@/lib/public-jobs";
import { JOB_TABS, TAB_STATUSES, type JobTab } from "@/lib/job-progress";

/** Public-safe columns only. Never add companies.owner_id or jobs.created_by here. */
export const PUBLIC_COMPANY_COLS = "id, name, slug, account_type, logo_url, about, website, city, state, is_demo, created_at";
export const PUBLIC_JOB_COLS =
  "id, company_id, title, slug, description, category_slug, subcategory_slug, employment_type, work_arrangement, address, city, state, zip, market_slug, salary_min, salary_max, salary_period, hide_salary, post_type, status, published_at, expires_at, is_demo, created_at, experience_level, require_resume, referral_bonus";
export const JOB_CARD_COLS = "id, slug, title, company:companies(name, logo_url, slug), city, state, work_arrangement, employment_type, salary_min, salary_max, salary_period, hide_salary, post_type, published_at, is_demo, experience_level, referral_bonus";
const LIST_COLS = JOB_CARD_COLS;
const DETAIL_COLS = `${PUBLIC_JOB_COLS}, company:companies(${PUBLIC_COMPANY_COLS})`;

export type PublicJobFilters = {
  q?: string | undefined;
  category?: string | undefined;
  subcategories?: string[] | undefined;
  markets?: string[] | undefined;
  employmentTypes?: string[] | undefined;
  workArrangements?: string[] | undefined;
  postedWithinDays?: number | undefined;
  experience?: string | undefined;
  companyId?: string | undefined;
  excludeId?: string | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
  sort?: PublicSort | undefined;
};

/** Live jobs only: real before sample, newest within each group, 20 per page. */
export async function listPublicJobs(f: PublicJobFilters = {}, client = supabase) {
  const size = f.pageSize ?? PAGE_SIZE;
  const p = Math.max(1, Math.floor(f.page ?? 1));
  const base = () => {
  let q = client
    .from("jobs")
    .select(LIST_COLS, { count: "exact" })
    .eq("status", "active").eq("is_demo", false);
  if (f.q?.trim()) q = q.textSearch("search", f.q.trim().slice(0, 200), { type: "websearch" });
  if (f.category) q = q.eq("category_slug", f.category);
  if (f.subcategories?.length) q = q.in("subcategory_slug", f.subcategories);
  if (f.markets?.length) q = q.in("market_slug", f.markets);
  if (f.employmentTypes?.length) q = q.in("employment_type", f.employmentTypes as never);
  if (f.workArrangements?.length) q = q.in("work_arrangement", f.workArrangements as never);
  if (f.postedWithinDays) q = q.gte("published_at", new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000 - f.postedWithinDays * 86_400_000).toISOString());
  if (f.experience && f.experience !== "any") q = q.eq("experience_level", f.experience);
  if (f.companyId) q = q.eq("company_id", f.companyId);
  if (f.excludeId) q = q.neq("id", f.excludeId);
  return q;
  };
  const offset = (p - 1) * size;
  const newest = () => base().order("published_at", { ascending: false }).order("id");
  if (f.sort === "newest") {
    const res = await newest().range(offset, offset + size - 1);
    return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
  }
  if (f.sort === "pay") {
    const first = await newest().range(0, 999);
    const rows = unwrap(first) ?? [];
    const total = first.count ?? 0;
    for (let from = 1000; from < total; from += 1000) rows.push(...(unwrap(await newest().range(from, from + 999)) ?? []));
    rows.sort((a, b) => annualPay(b) - annualPay(a) || newestJobOrder(a, b));
    return { rows: rows.slice(offset, offset + size), total };
  }
  // Featured first without depending on enum order; all other types share newest ordering.
  const [featured, firstRegular] = await Promise.all([
    newest().eq("post_type", "featured").range(offset, offset + size - 1),
    // Prefix lets the common first page run both independent reads concurrently.
    offset === 0 ? newest().neq("post_type", "featured").range(0, size - 1) : Promise.resolve(null),
  ]);
  const rows = unwrap(featured) ?? [];
  const featuredCount = featured.count ?? 0;
  const regularOffset = Math.max(0, offset - featuredCount);
  // Later-page regular offset depends on the Featured count; never fetch an unbounded prefix.
  const regular = firstRegular ?? await newest().neq("post_type", "featured").range(regularOffset, regularOffset + size - 1);
  const regularRows = unwrap(regular) ?? [];
  if (rows.length < size) rows.push(...regularRows.slice(0, size - rows.length));
  return { rows, total: featuredCount + (regular.count ?? 0) };
}
export type PublicJob = Awaited<ReturnType<typeof listPublicJobs>>["rows"][number];
export type PublicJobDetail = NonNullable<Awaited<ReturnType<typeof getPublicJobBySlug>>>;

/** Category / subcategory / market counts across live jobs (for filter counts). */
export async function listLiveFacets() {
  const counts = z.object({ total: z.number().nonnegative(), by_market: z.record(z.number().nonnegative()), by_category: z.record(z.number().nonnegative()), by_subcategory: z.record(z.number().nonnegative()) })
    .parse(unwrap(await supabase.rpc("public_job_counts")));
  return { total: counts.total, categories: counts.by_category, subs: counts.by_subcategory, markets: counts.by_market };
}

/** Public detail: only live jobs (RLS also hides others from the public). */
export async function getPublicJobBySlug(slug: string, client = supabase) {
  return unwrap(await client.from("jobs").select(DETAIL_COLS).eq("slug", slug).eq("status", "active").eq("is_demo", false).maybeSingle());
}

export async function getJobBySlug(slug: string) {
  return unwrap(await supabase.from("jobs").select(DETAIL_COLS).eq("slug", slug).maybeSingle());
}

export async function listCompanyJobs(companyId: string, page = 1, tab?: JobTab, includeApplicantCounts = true) {
  const { from, to } = pageRange(page);
  const selected = includeApplicantCounts
    ? supabase.from("jobs").select(`${DETAIL_COLS}, rejection_reason, created_at, paid_at, applications(count)`, { count: "exact" })
    : supabase.from("jobs").select(`${DETAIL_COLS}, rejection_reason, created_at, paid_at`, { count: "exact" });
  let query = selected
    .eq("company_id", companyId)
    .eq("is_demo", false)
    .order("created_at", { ascending: false })
    .range(from, to);
  if (tab) query = query.in("status", TAB_STATUSES[tab]);
  const res = await query;
  const rows = unwrap(res) ?? [];
  return { rows: rows.map(row => ({ ...row, applications: "applications" in row ? row.applications : null })), total: res.count ?? 0 };
}
export async function companyJobTabCounts(companyId: string): Promise<Record<JobTab, number>> {
  const counts = await Promise.all(JOB_TABS.map(async (tab) => {
    const res = await supabase.from("jobs").select("id", { count: "exact", head: true }).eq("company_id", companyId).in("status", TAB_STATUSES[tab]);
    unwrap(res); return [tab, res.count ?? 0] as const;
  }));
  return Object.fromEntries(counts) as Record<JobTab, number>;
}

const jobBase = z.object({
    company_id: z.string().uuid(),
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(30).max(10000),
    category_slug: z.string().min(1).max(80),
    subcategory_slug: z.string().max(80).nullable().optional(),
    employment_type: z.enum(["full_time", "part_time", "temporary", "contract", "internship"]),
    work_arrangement: z.enum(["on_site", "hybrid", "remote"]).default("on_site"),
    address: z.string().trim().max(200).nullable().optional(),
    city: z.string().trim().min(1).max(80),
    state: z.string().trim().min(2).max(40),
    zip: z.string().trim().max(10).nullable().optional(),
    market_slug: z.string().max(80).nullable().optional(),
    salary_min: z.number().nonnegative().nullable().optional(),
    salary_max: z.number().nonnegative().nullable().optional(),
    salary_period: z.enum(["hour", "day", "week", "month", "year"]).nullable().optional(),
    hide_salary: z.boolean().default(false),
    post_type: z.enum(["free", "standard", "featured", "plan"]).default("free"),
    experience_level: z.enum(["any", "entry", "mid", "senior"]).default("any"),
    require_resume: z.boolean().default(false),
    referral_bonus: z.number().nonnegative().nullable().optional(),
    client_id: z.string().uuid().nullable().optional(),
    ai_written: z.boolean().optional(),
  });
export const jobSchema = jobBase.refine((v) => v.salary_min == null || v.salary_max == null || v.salary_max >= v.salary_min, {
    message: "Maximum salary must be at least the minimum.",
    path: ["salary_max"],
  });

/** The company's own past jobs (title + date) for "Copy a previous job". */
export async function listCompanyJobTitles(companyId: string, limit = 50) {
  return unwrap(await supabase.from("jobs").select("id, title, created_at").eq("company_id", companyId).eq("is_demo", false).order("created_at", { ascending: false }).limit(limit)) ?? [];
}

/** Full job (any status the caller may see) for editing. */
export async function getJobById(id: string) {
  return unwrap(await supabase.from("jobs").select(`${DETAIL_COLS}, client_id, ai_written, rejection_reason, paid_at`).eq("id", id).maybeSingle());
}

/** Dashboard counts, counted by the database (no row cap). */
export async function companyJobCounts(companyId: string) {
  const count = async (status?: JobStatus) => {
    let q = supabase.from("jobs").select("id", { count: "exact", head: true }).eq("company_id", companyId);
    if (status) q = q.eq("status", status);
    const res = await q; unwrap(res); return res.count ?? 0;
  };
  const [total, active, pending] = await Promise.all([count(), count("active"), count("pending_approval")]);
  return { total, active, pending };
}

/** Statuses that count as an "open" free post. */
export const OPEN_STATUSES: JobStatus[] = ["pending_approval", "active", "paused"];
export async function hasOpenFreePost(companyId: string) {
  const res = await supabase.from("jobs").select("id", { count: "exact", head: true })
    .eq("company_id", companyId).eq("post_type", "free").in("status", OPEN_STATUSES);
  unwrap(res);
  return (res.count ?? 0) > 0;
}

/** Free → pending_approval; paid → draft (or draft when asDraft). Slug, created_by, dates and is_demo are set by the database. */
export async function createJob(input: z.input<typeof jobSchema>, opts: { asDraft?: boolean } = {}) {
  const v = jobSchema.parse(input);
  const status: JobStatus = v.post_type === "free" && !opts.asDraft ? "pending_approval" : "draft";
  return unwrap(await supabase.from("jobs").insert({ ...compact(v), status } as Insert<"jobs">).select("id, slug, status").single());
}

export type JobEdit = Partial<Omit<z.input<typeof jobSchema>, "company_id">>;

/** Returns `requeued: true` when editing a live job sent it back for review. */
export async function updateJob(id: string, input: JobEdit) {
  const v = jobBase.omit({ company_id: true }).partial().parse(input);
  const before = unwrap(await supabase.from("jobs").select("status").eq("id", id).single());
  const after = unwrap(await supabase.from("jobs").update(compact(v)).eq("id", id).select("id, status").single());
  return { ...after!, requeued: before?.status !== "pending_approval" && after?.status === "pending_approval" };
}

/** Allowed employer moves: active→paused, paused→active, any→closed, pending_approval→draft. */
export type EmployerStatusMove = "paused" | "active" | "closed" | "draft";
export async function setJobStatus(id: string, status: EmployerStatusMove) {
  return unwrap(await supabase.from("jobs").update({ status }).eq("id", id).select("id, status").single());
}

/** Optional extra email that gets each new applicant. Empty string clears it. */
export async function setJobApplicationsEmail(jobId: string, email: string) {
  unwrap(await supabase.rpc("set_job_applications_email", { _job_id: jobId, _email: email.trim() }));
}

/** The job's extra applications email, or null when none is set. */
export async function getJobApplicationsEmail(jobId: string) {
  return unwrap(await supabase.rpc("get_job_applications_email", { _job_id: jobId })) as string | null;
}

/** Submit a free draft for approval. */
export async function submitFreeJob(id: string) {
  return unwrap(await supabase.from("jobs").update({ status: "pending_approval" }).eq("id", id).select("id, status").single());
}

/** Blocked by the database when the job has applicants — offer "Close job" instead. */
export async function deleteJob(id: string) {
  const res = await supabase.from("jobs").delete().eq("id", id).select("id");
  unwrap(res);
  if (!res.data?.length) throw new DbFriendlyError(JOB_HAS_APPLICANTS);
}

/** Home: real before sample, then featured and newest. Public columns only. */
export async function listHomeJobs(limit = 100) {
  const { rows } = await listPublicJobs({ pageSize: limit, sort: "featured" });
  return rows.sort(homeJobOrder);
}
