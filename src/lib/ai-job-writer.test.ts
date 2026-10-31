import { describe, expect, it, vi } from "vitest";
const { invoke } = vi.hoisted(() => ({ invoke: vi.fn(async () => ({ data: null, error: null })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
import { toFormFields, validPair, warmUpJobWriter } from "./ai-job-writer";
const base = { title: null, description: null, category_slug: null, subcategory_slug: null, alternatives: null, employment_type: null, work_arrangement: null, city: null, state: null, salary_min: null, salary_max: null, salary_period: null };
describe("ai job writer mapping", () => {
  it("prefills Brooklyn and NY as a complete location", () => { expect(toFormFields({ ...base, city: "Brooklyn", state: "NY" }).location).toBe("Brooklyn, NY"); });
  it("keeps returned adjustment notices", () => { expect(toFormFields({ ...base, notices: ["Clarified the job title", "Removed duplicate sections"] }).notices).toEqual(["Clarified the job title", "Removed duplicate sections"]); });
  it("has no notices when none are returned", () => { expect(toFormFields(base).notices).toEqual([]); });
  it("leaves null fields empty", () => {
    const f = toFormFields(base);
    expect([f.title, f.description, f.job_type, f.work_mode, f.location, f.min, f.max]).toEqual(["", "", "", "", "", "", ""]);
  });
  it("maps filled fields", () => {
    const f = toFormFields({ ...base, employment_type: "part_time", work_arrangement: "hybrid", city: "Lakewood", state: "NJ", salary_min: 20, salary_max: 25, salary_period: "hour" });
    expect([f.job_type, f.work_mode, f.location, f.min, f.max, f.period]).toEqual(["Part-time", "Hybrid", "Lakewood, NJ", "20", "25", "hour"]);
  });
  it("drops unknown categories", () => {
    expect(validPair({ category_slug: "not-real", subcategory_slug: null })).toBeUndefined();
  });
  it("pings the writer once to warm it up", async () => {
    invoke.mockClear();
    warmUpJobWriter();
    await Promise.resolve();
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("ai-job-writer", { body: { action: "ping" } });
  });
});
