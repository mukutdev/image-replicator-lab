import { describe, expect, it, vi } from "vitest";
vi.mock("./public-data.functions", () => ({ readSeoPage: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));
import { seoInputError, seoPageHead } from "./seo-pages";
const defaults = { title: "Existing page title", description: "Existing page description", ogDescription: "Existing sharing description" };
const value = (head: ReturnType<typeof seoPageHead>, key: string) => head.meta.find(m => "name" in m && m.name === key || "property" in m && m.property === key)?.content;
describe("SEO row fallback", () => {
  it("keeps existing defaults when the row is missing", () => {
    const head = seoPageHead(null, defaults, "/jobs");
    expect(head.meta[0]).toEqual({ title: "Existing page title" });
    expect(value(head, "description")).toBe("Existing page description");
    expect(value(head, "og:description")).toBe("Existing sharing description");
  });
  it("uses saved titles and descriptions in the head", () => {
    const head = seoPageHead({ key: "jobs", title: "Saved title", description: "Saved description", updated_at: null }, defaults, "/jobs");
    expect(head.meta[0]).toEqual({ title: "Saved title" });
    expect(value(head, "description")).toBe("Saved description");
    expect(value(head, "og:description")).toBe("Saved description");
  });
  it("falls back for empty override fields", () => {
    const head = seoPageHead({ key: "jobs", title: " ", description: null, updated_at: null }, defaults, "/jobs");
    expect(head.meta[0]).toEqual({ title: "Existing page title" });
    expect(value(head, "description")).toBe("Existing page description");
  });
  it("allows both fields empty to restore defaults", () => expect(seoInputError("", "")).toBeNull());
  it("requires title length 10–70", () => {
    expect(seoInputError("123456789", "d".repeat(50))).not.toBeNull();
    expect(seoInputError("t".repeat(10), "d".repeat(50))).toBeNull();
    expect(seoInputError("t".repeat(70), "d".repeat(50))).toBeNull();
    expect(seoInputError("t".repeat(71), "d".repeat(50))).not.toBeNull();
  });
  it("requires description length 50–160", () => {
    expect(seoInputError("t".repeat(10), "d".repeat(49))).not.toBeNull();
    expect(seoInputError("t".repeat(10), "d".repeat(160))).toBeNull();
    expect(seoInputError("t".repeat(10), "d".repeat(161))).not.toBeNull();
  });
});