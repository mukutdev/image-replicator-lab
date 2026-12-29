import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Report a listing: report_job (anyone), admin_job_reports / admin_resolve_job_report (admins). Access is enforced in the database. */
type RpcResult = { data: unknown; error: { message: string } | null };
const rpc = async (name: string, args: Record<string, unknown> = {}): Promise<unknown> => {
  const { data, error } = await (supabase.rpc as unknown as (n: string, a: Record<string, unknown>) => Promise<RpcResult>)(name, args);
  if (error) throw new Error(error.message);
  return data;
};

export const REPORT_REASONS = [
  { value: "scam", label: "Looks like a scam or asks for money" },
  { value: "wrong_info", label: "Wrong or misleading information" },
  { value: "filled", label: "Job is already filled" },
  { value: "offensive", label: "Offensive or inappropriate" },
  { value: "duplicate", label: "Duplicate listing" },
  { value: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["value"];
export const REPORT_DETAILS_MAX = 1000;
export const reasonLabel = (r: string) => REPORT_REASONS.find((x) => x.value === r)?.label ?? r;

export async function reportJob(jobId: string, reason: ReportReason, details?: string, email?: string): Promise<{ duplicate: boolean }> {
  const r = z.object({ ok: z.boolean(), duplicate: z.boolean() }).parse(await rpc("report_job", {
    _job_id: z.string().uuid().parse(jobId),
    _reason: reason,
    _details: details?.trim() ? details.trim().slice(0, REPORT_DETAILS_MAX) : null,
    _email: email?.trim() ? email.trim() : null,
  }));
  return { duplicate: r.duplicate };
}

const reportSchema = z.object({
  id: z.string(), job_id: z.string(), job_title: z.string(), job_slug: z.string().nullable(), job_status: z.string(),
  company_name: z.string().nullable(), reason: z.string(), details: z.string().nullable(), reporter_email: z.string().nullable(),
  created_at: z.string(), resolved_at: z.string().nullable(), resolution: z.string().nullable(), open_on_job: z.coerce.number(),
});
export type JobReport = z.infer<typeof reportSchema>;
export type ReportStatus = "open" | "resolved" | "all";

export const jobReportsQuery = (userId: string, status: ReportStatus) => queryOptions({
  queryKey: ["admin", "job-reports", userId, status],
  queryFn: async () => z.array(reportSchema).parse(await rpc("admin_job_reports", { _status: status }) ?? []),
});

export const resolveJobReport = (reportId: string, action: "dismiss" | "close_job") =>
  rpc("admin_resolve_job_report", { _report_id: reportId, _action: action });
