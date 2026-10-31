import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { clearPaidPostDraft, DRAFT_DEBOUNCE, DRAFT_MAX_AGE, readDraft, rememberVersion, removeDraft, writeDraft } from "./form-drafts";
let values: Map<string, string>;
beforeEach(() => {
  values = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());
describe("form draft rules", () => {
  it("debounces at 500ms", () => { expect(DRAFT_DEBOUNCE).toBe(500); });
  it("expires after seven days", () => {
    expect(DRAFT_MAX_AGE).toBe(604800000);
    writeDraft("key", { timestamp: 100, value: { title: "Job" }, versions: [] });
    expect(readDraft("key", 100 + 604800000)).not.toBeNull();
    expect(readDraft("key", 101 + 604800000)).toBeNull();
    expect(values.has("key")).toBe(false);
  });
  it("restores every field and the current step for the same user only", () => {
    const value = { step: 3, prompt: "Rough notes", description: "<p>AI text</p>", category: "sales", alternatives: ["retail"], salary: "24", plan: "featured" };
    writeDraft("ja:draft:post-job:alice", { timestamp: Date.now(), value, versions: ["older"] });
    expect(readDraft("ja:draft:post-job:alice")?.value).toEqual(value);
    expect(readDraft("ja:draft:post-job:bob")).toBeNull();
  });
  it("keeps only the last five versions across reloads", () => {
    let versions: string[] = [];
    for (let i = 0; i < 7; i++) versions = rememberVersion(versions, `v${i}`);
    writeDraft("key", { timestamp: Date.now(), value: { description: "current" }, versions });
    expect(readDraft("key")?.versions).toEqual(["v2", "v3", "v4", "v5", "v6"]);
  });
  it("retains a checkout draft until its own payment is confirmed", () => {
    writeDraft("ja:draft:post-job:alice", { timestamp: Date.now(), value: { title: "Job" }, versions: [], checkoutJobId: "job-1" });
    clearPaidPostDraft("alice", "job-2");
    expect(readDraft("ja:draft:post-job:alice")).not.toBeNull();
    clearPaidPostDraft("alice", "job-1");
    expect(readDraft("ja:draft:post-job:alice")).toBeNull();
  });
  it("isolates application notes by user and job and clears on success", () => {
    writeDraft("ja:draft:apply:alice:job-1", { timestamp: Date.now(), value: { note: "Hello" }, versions: [] });
    expect(readDraft("ja:draft:apply:alice:job-2")).toBeNull();
    expect(readDraft("ja:draft:apply:bob:job-1")).toBeNull();
    removeDraft("ja:draft:apply:alice:job-1");
    expect(readDraft("ja:draft:apply:alice:job-1")).toBeNull();
  });
  it("ignores corrupted drafts", () => { values.set("key", "{bad"); expect(readDraft("key")).toBeNull(); });
  it("does not throw when storage is blocked", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } });
    expect(readDraft("key")).toBeNull();
    expect(writeDraft("key", { timestamp: 1, value: { note: "hi" }, versions: [] })).toBe(false);
    expect(() => removeDraft("key")).not.toThrow();
  });
});