import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { adminRpc } from "@/lib/admin-rpc";

export const aiContentTypeSchema = z.enum(["job_post", "outreach", "interview_summary"]);
export type AiContentType = z.infer<typeof aiContentTypeSchema>;
export const aiContentSchema = z.object({
  item_type: aiContentTypeSchema, ref_id: z.string().uuid(), job_id: z.string().uuid().nullable(),
  title: z.string(), company_name: z.string().nullable(), status: z.string(), excerpt: z.string().nullable(),
  problem: z.string().nullable(), created_at: z.string(),
});
export type AiContent = z.infer<typeof aiContentSchema>;
export const aiUsageSchema = z.object({
  kind: z.string(), calls: z.number(), users: z.number(), tokens_in: z.number(), tokens_out: z.number(),
  cost_usd: z.number(), last_at: z.string().nullable(),
});
export type AiUsage = z.infer<typeof aiUsageSchema>;

export const aiContentQuery = (userId: string, type: AiContentType | null) => queryOptions({
  queryKey: ["admin", "ai-content", userId, type],
  queryFn: async () => z.array(aiContentSchema).parse(await adminRpc("admin_ai_content", { _type: aiContentTypeSchema.nullable().parse(type), _limit: 100 })),
});
export const aiUsageQuery = (userId: string, days: number) => queryOptions({
  queryKey: ["admin", "ai-usage", userId, days],
  queryFn: async () => z.array(aiUsageSchema).parse(await adminRpc("admin_ai_usage", { _days: z.union([z.literal(7), z.literal(30), z.literal(90)]).parse(days) })),
});

export function aiFeatureName(kind: string): string {
  const names: Record<string, string> = { job_writer: "AI job writer", candidate_search: "AI candidate search", resume_parse: "Resume reading", resume_builder: "Resume builder", resume_pdf: "Resume PDF", recruit_criteria: "AI Recruit helper" };
  if (names[kind]) return names[kind];
  if (kind.startsWith("rewrite_")) return `Rewrite: ${kind.slice(8)}`;
  if (kind.startsWith("prescreen_")) return "Interview AI";
  return kind;
}
export function aiCost(row: Pick<AiUsage, "cost_usd" | "tokens_in" | "tokens_out">): string {
  if (row.cost_usd === 0 && row.tokens_in === 0 && row.tokens_out === 0) return "not tracked";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(row.cost_usd);
}