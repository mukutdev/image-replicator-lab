import { z } from "zod";
import { htmlToText, sanitizeDescription } from "@/lib/rich-text";
import type { BulkDraft } from "@/lib/recruiter-trial";

export type BulkField = "title" | "category_slug" | "city" | "state" | "description" | "salary_min" | "salary_max";
export type BulkIssue = { fields: BulkField[]; message: string };

export function bulkJobIssues(job: BulkDraft): BulkIssue[] {
  const issues: BulkIssue[] = [];
  if (job.title.trim().length < 3) issues.push({ fields: ["title"], message: "Add a job title." });
  if (!job.category_slug.trim()) issues.push({ fields: ["category_slug"], message: "Choose a category." });
  if (!job.city.trim()) issues.push({ fields: ["city"], message: "Add the city." });
  if (job.state.trim().length < 2) issues.push({ fields: ["state"], message: "Add the state (e.g. NY)." });
  if (htmlToText(sanitizeDescription(job.description)).length < 30) issues.push({ fields: ["description"], message: "Add a bit more to the description." });
  if (job.salary_min != null && job.salary_max != null && job.salary_max < job.salary_min) {
    issues.push({ fields: ["salary_min", "salary_max"], message: "Maximum pay must be at least the minimum." });
  }
  return issues;
}

export function bulkSaveError(error: unknown): string {
  if (error instanceof z.ZodError) return error.issues.map(issue => issue.message).join(" ");
  const message = typeof error === "string" ? error : error && typeof error === "object" && "message" in error && typeof error.message === "string" ? error.message : "This draft could not be saved.";
  if (/^\s*[\[{]/.test(message)) {
    try {
      const parsed: unknown = JSON.parse(message);
      const issues = z.array(z.object({ message: z.string() })).safeParse(parsed);
      if (issues.success) return issues.data.map(issue => issue.message).join(" ") || "This draft could not be saved.";
      const single = z.object({ message: z.string() }).safeParse(parsed);
      return single.success ? single.data.message : "This draft could not be saved.";
    } catch { return "This draft could not be saved."; }
  }
  return message;
}

/** Validation gates both creates and updates; one failed card never blocks another. */
export async function saveBulkDrafts(jobs: BulkDraft[], save: (job: BulkDraft) => Promise<void>, reportError: (key: string, message: string) => void) {
  for (const job of jobs) {
    if (job.sent || bulkJobIssues(job).length) continue;
    try { await save(job); }
    catch (error) { reportError(job.key, bulkSaveError(error)); }
  }
}