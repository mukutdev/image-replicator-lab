import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { DbFriendlyError, JOB_HAS_APPLICANTS, unwrap } from "./errors";
import { compact, pageRange, type Insert, type JobStatus } from "./types";

const LIST_COLS =
  "id, slug, title, category_slug, subcategory_slug, employment_type, work_arrangement, city, state, market_slug, salary_min, salary_max, salary_period, hide_salary, post_type, status, published_at, expires_at, is_demo, company:companies(id, name, slug, logo_url, is_demo)";
const DETAIL_COLS = `${LIST_COLS}, description, address, zip, company_id`;

export type PublicJobFilters = {
  q?: string;
  category?: string;
  subcategory?: string;
  market?: string;
  employmentType?: string;
  workArrangement?: string;
  page?: number;
};

/** Live jobs only: status active and not expired. 20 per page. */
export async function listPublicJobs(f: PublicJobFilters = {}) {
  const { from, to } = pageRange(f.page ?? 1);
  let q = supabase
    .from("jobs")
    .select(LIST_COLS, { count: "exact" })
    .eq("status", "active")
    .gt("expires_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .range(from, to);
  if (f.q?.trim()) q = q.textSearch("search", f.q.trim().slice(0, 200), { type: "websearch" });
  if (f.category) q = q.eq("category_slug", f.category);
  if (f.subcategory) q = q.eq("subcategory_slug", f.subcategory);
  if (f.market) q = q.eq("market_slug", f.market);
  if (f.employmentType) q = q.eq("employment_type", f.employmentType as never);
  if (f.workArrangement) q = q.eq("work_arrangement", f.workArrangement as never);
  const res = await q;
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
}

export async function getJobBySlug(slug: string) {
  return unwrap(await supabase.from("jobs").select(DETAIL_COLS).eq("slug", slug).maybeSingle());
}

export async function listCompanyJobs(companyId: string, page = 1) {
  const { from, to } = pageRange(page);
  const res = await supabase
    .from("jobs")
    .select(`${LIST_COLS}, rejection_reason, created_at, applications(count)`, { count: "exact" })
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .range(from, to);
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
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
  });
export const jobSchema = jobBase.refine((v) => v.salary_min == null || v.salary_max == null || v.salary_max >= v.salary_min, {
    message: "Maximum salary must be at least the minimum.",
    path: ["salary_max"],
  });

/** Full job (any status the caller may see) for editing. */
export async function getJobById(id: string) {
  return unwrap(await supabase.from("jobs").select(`${DETAIL_COLS}, rejection_reason`).eq("id", id).maybeSingle());
}

/** Lightweight status list for dashboard counts. */
export async function listCompanyJobStatuses(companyId: string) {
  return unwrap(await supabase.from("jobs").select("id, status, post_type").eq("company_id", companyId).limit(1000)) ?? [];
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
