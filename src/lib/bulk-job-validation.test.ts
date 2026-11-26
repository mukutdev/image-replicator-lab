import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { bulkJobIssues, bulkSaveError, saveBulkDrafts } from "./bulk-job-validation";
import type { BulkDraft } from "./recruiter-trial";

const job: BulkDraft = { key: "valid", title: "Teacher", company_name: "", category_slug: "education", subcategory_slug: null,
  city: "Brooklyn", state: "NY", description: "x".repeat(30), employment_type: "full_time", work_arrangement: "on_site",
  salary_min: 35, salary_max: 45, salary_period: "hour", notices: [] };

describe("bulk draft field validation", () => {
  it("requires a title of at least 3 trimmed characters", () => {
    expect(bulkJobIssues({ ...job, title: " ab " })).toEqual([{ fields: ["title"], message: "Add a job title." }]);
    expect(bulkJobIssues({ ...job, title: " abc " })).toEqual([]);
  });
  it("requires a category", () => {
    expect(bulkJobIssues({ ...job, category_slug: " " })).toEqual([{ fields: ["category_slug"], message: "Choose a category." }]);
  });
  it("requires a city", () => {
    expect(bulkJobIssues({ ...job, city: " " })).toEqual([{ fields: ["city"], message: "Add the city." }]);
  });
  it("requires a state of at least 2 trimmed characters", () => {
    expect(bulkJobIssues({ ...job, state: " N " })).toEqual([{ fields: ["state"], message: "Add the state (e.g. NY)." }]);
    expect(bulkJobIssues({ ...job, state: " NY " })).toEqual([]);
  });
  it("requires 30 characters of description text, not markup", () => {
    expect(bulkJobIssues({ ...job, description: `<p><strong>${"x".repeat(29)}</strong></p>` })).toEqual([{ fields: ["description"], message: "Add a bit more to the description." }]);
    expect(bulkJobIssues({ ...job, description: `<p>${"x".repeat(30)}</p>` })).toEqual([]);
    expect(bulkJobIssues({ ...job, description: "<p>&nbsp;&nbsp;</p>" })).toHaveLength(1);
  });
  it("requires maximum pay to be at least minimum pay", () => {
    expect(bulkJobIssues({ ...job, salary_max: 34 })).toEqual([{ fields: ["salary_min", "salary_max"], message: "Maximum pay must be at least the minimum." }]);
    expect(bulkJobIssues({ ...job, salary_max: 35 })).toEqual([]);
    expect(bulkJobIssues({ ...job, salary_max: null })).toEqual([]);
  });
  it("skips invalid new and existing cards, still saving the other cards", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    await saveBulkDrafts([{ ...job, key: "new-invalid", title: "" }, { ...job, key: "update-invalid", id: "existing", city: "" }, job], save, vi.fn());
    expect(save).toHaveBeenCalledExactlyOnceWith(job);
  });
  it("continues after save errors and skips submitted cards", async () => {
    const save = vi.fn().mockRejectedValueOnce({ message: "Original save error" }).mockResolvedValue(undefined);
    const report = vi.fn();
    await saveBulkDrafts([job, { ...job, key: "second" }, { ...job, key: "sent", sent: true }], save, report);
    expect(save).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledExactlyOnceWith("valid", "Original save error");
  });
  it("shows error message text without Zod or JSON dumps", () => {
    const parsed = z.string().min(3, "Add a job title.").safeParse("");
    if (parsed.success) throw new Error("Expected failed validation");
    expect(bulkSaveError(parsed.error)).toBe("Add a job title.");
    expect(bulkSaveError(new Error(parsed.error.message))).toBe("Add a job title.");
    expect(bulkSaveError({ message: "Server refused this draft" })).toBe("Server refused this draft");
    expect(bulkSaveError(new Error('{"code":"invalid_type","path":["title"]}'))).toBe("This draft could not be saved.");
  });
});