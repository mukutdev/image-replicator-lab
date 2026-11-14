import { describe, expect, it } from "vitest";
import { canReusePostingDraft } from "./posting-draft";

const draft = { company_id: "company-1", status: "draft", paid_at: null };

describe("posting retry: reuse vs create", () => {
  it("reuses an unpaid draft belonging to this company", () => {
    expect(canReusePostingDraft(draft, "company-1")).toBe(true);
  });
  it("creates instead of reusing a paid draft", () => {
    expect(canReusePostingDraft({ ...draft, paid_at: "2026-11-14T17:08:00Z" }, "company-1")).toBe(false);
  });
  it("creates instead of reusing a pending_approval job", () => {
    expect(canReusePostingDraft({ ...draft, status: "pending_approval" }, "company-1")).toBe(false);
  });
  it("creates instead of reusing an active job", () => {
    expect(canReusePostingDraft({ ...draft, status: "active" }, "company-1")).toBe(false);
  });
  it("creates when the remembered job is missing", () => {
    expect(canReusePostingDraft(null, "company-1")).toBe(false);
    expect(canReusePostingDraft(undefined, "company-1")).toBe(false);
  });
  it("creates instead of reusing another company's unpaid draft", () => {
    expect(canReusePostingDraft(draft, "company-2")).toBe(false);
  });
});