import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { DbFriendlyError, JOB_HAS_APPLICANTS, rangeOrEmpty, unwrap } from "./errors";
import { compact, PAGE_SIZE, pageRange, type Insert, type JobStatus } from "./types";
import { annualPay, homeJobOrder, newestJobOrder, relevanceJobOrder, type PublicSort } from "@/lib/public-jobs";
import { JOB_TABS, TAB_STATUSES, type JobTab } from "@/lib/job-progress";
import { categoryBySlug } from "@/config/categories";

/** Public-safe columns only. Never add companies.owner_id or jobs.created_by here. */
export const PUBLIC_COMPANY_COLS = "id, name, slug, account_type, logo_url, about, website, city, state, is_demo, created_at";
export const PUBLIC_JOB_COLS =
  "id, company_id, title, slug, description, category_slug, subcategory_slug, employment_type, work_arrangement, address, city, state, zip, market_slug, salary_min, salary_max, salary_period, hide_salary, post_type, status, published_at, expires_at, is_demo, created_at, experience_level, require_resume, referral_bonus, employer_label, commission_only";
export const JOB_CARD_COLS = "id, slug, title, company:companies(name, logo_url, slug), city, state, market_slug, category_slug, work_arrangement, employment_type, salary_min, salary_max, salary_period, hide_salary, post_type, published_at, is_demo, experience_level, referral_bonus, employer_label, commission_only";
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

/** "Now" for the public live-job rule (expires_at > now), shared by lists, counts, similar jobs and the job page. */
export const liveSince = () => new Date().toISOString();

/** Live jobs only: real before sample, newest within each group, 20 per page. */
export async function listPublicJobs(f: PublicJobFilters = {}, client = supabase) {
  const size = f.pageSize ?? PAGE_SIZE;
  const p = Math.max(1, Math.floor(f.page ?? 1));
  const base = () => filtered(client.from("jobs").select(LIST_COLS, { count: "exact" }));
  // Same filters for the card read and the head-only Featured count.
  function filtered<Q>(input: Q): Q {
  // Same live rule for every viewer (Aron C16: 129 signed out vs 139 signed in): RLS hides ended jobs from visitors
  // but shows them to admins/company members, so the end date is filtered here too.
  let q = (input as unknown as ReturnType<typeof countBase>)
    .eq("status", "active").eq("is_demo", false).gt("expires_at", liveSince());
  if (f.q?.trim()) q = q.textSearch("search", f.q.trim().slice(0, 200), { type: "websearch" });
  if (f.category) q = q.eq("category_slug", f.category);
  if (f.subcategories?.length) q = q.in("subcategory_slug", f.subcategories);
  if (f.markets?.length) q = q.in("market_slug", f.markets);
  if (f.employmentTypes?.length) q = q.in("employment_type", f.employmentTypes as never);
  if (f.workArrangements?.length) q = q.in("work_arrangement", f.workArrangements as never);
  if (f.postedWithinDays) q = q.gte("published_at", new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000 - f.postedWithinDays * 86_400_000).toISOString());
  if (f.experience && f.experience !== "any") q = q.eq("experience_level", f.experience);
  // A company page never lists jobs that hide their employer behind a label.
  if (f.companyId) q = q.eq("company_id", f.companyId).is("employer_label", null);
  if (f.excludeId) q = q.neq("id", f.excludeId);
  return q as unknown as Q;
  }
  const offset = (p - 1) * size;
  function countBase() { return client.from("jobs").select("id", { count: "exact", head: true }); }
  const newest = () => base().order("published_at", { ascending: false }).order("id");
  // A page past the end has no reliable count in its response; read the exact total separately.
  const pastEnd = async <T,>(page: { rows: T[]; total: number }) => {
    if (offset === 0 || page.rows.length) return page;
    const head = await filtered(countBase());
    unwrap(head);
    return { rows: page.rows, total: head.count ?? page.total };
  };
  if (f.sort === "newest") {
    return pastEnd(rangeOrEmpty(await newest().range(offset, offset + size - 1)));
  }
  // A keyword search never pins Featured jobs; they keep their badge where they fall.
  const keyword = f.q?.trim() ?? "";
  // Whole-result orders: read every matching card (in 1000-row batches), sort, then page.
  const allSorted = async (by: "pay" | "relevance") => {
    const first = await newest().range(0, 999);
    const rows = unwrap(first) ?? [];
    const total = first.count ?? 0;
    for (let from = 1000; from < total; from += 1000) rows.push(...(unwrap(await newest().range(from, from + 999)) ?? []));
    rows.sort(by === "pay" ? (a, b) => annualPay(b) - annualPay(a) || newestJobOrder(a, b) : relevanceJobOrder(keyword, (s) => categoryBySlug(s)?.name));
    return { rows: rows.slice(offset, offset + size), total };
  };
  if (f.sort === "pay") return allSorted("pay");
  if (keyword) return allSorted("relevance");
  // Featured first without depending on enum order; all other types share newest ordering.
  const regularRange = (from: number, n: number) => newest().neq("post_type", "featured").range(from, from + n - 1);
  if (offset === 0) {
    // First page runs both independent reads concurrently.
    const [featured, regular] = await Promise.all([newest().eq("post_type", "featured").range(0, size - 1), regularRange(0, size)]);
    const f1 = rangeOrEmpty(featured), r1 = rangeOrEmpty(regular);
    return { rows: [...f1.rows, ...r1.rows].slice(0, size), total: f1.total + r1.total };
  }
  // Later pages: count Featured first so no range ever starts past a known count.
  const head = await filtered(countBase()).eq("post_type", "featured");
  unwrap(head);
  const featuredCount = head.count ?? 0;
  if (offset < featuredCount) {
    const f = rangeOrEmpty(await newest().eq("post_type", "featured").range(offset, offset + size - 1));
    const need = size - f.rows.length;
    // Always read at least one regular row so the total stays exact.
    const r = rangeOrEmpty(await regularRange(0, Math.max(1, need)));
    return { rows: [...f.rows, ...r.rows.slice(0, Math.max(0, need))], total: featuredCount + r.total };
  }
  const r = rangeOrEmpty(await regularRange(offset - featuredCount, size));
  return pastEnd({ rows: r.rows, total: featuredCount + r.total });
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
  return unwrap(await client.from("jobs").select(DETAIL_COLS).eq("slug", slug).eq("status", "active").eq("is_demo", false).gt("expires_at", liveSince()).maybeSingle());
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
  const { rows, total } = rangeOrEmpty(await query);
  return { rows: rows.map(row => ({ ...row, applications: "applications" in row ? row.applications : null })), total };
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
    commission_only: z.boolean().default(false),
    post_type: z.enum(["free", "standard", "featured", "plan", "trial"]).default("free"),
    experience_level: z.enum(["any", "entry", "mid", "senior"]).default("any"),
    require_resume: z.boolean().default(false),
    referral_bonus: z.number().nonnegative().nullable().optional(),
    client_id: z.string().uuid().nullable().optional(),
    employer_label: z.string().trim().max(120).nullable().optional(),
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
