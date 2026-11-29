import { describe, expect, it } from "vitest";
import { addEntryTo, entriesForEmail, pruneEntries, remainingAfter, validateResumeFile, QUICK_APPLY_TTL_MS, type QuickApplyEntry } from "./quick-apply";

const now = 1_800_000_000_000;
const e = (id: string, ago = 0, email = "a@x.com"): QuickApplyEntry => ({ pending_id: id, claim: "c" + id, job_id: "j" + id, job_title: "T", email, saved_at: now - ago });

describe("quick apply storage", () => {
  it("drops entries older than 30 days", () => {
    expect(pruneEntries([e("1", QUICK_APPLY_TTL_MS + 1), e("2", 1000)], now).map(x => x.pending_id)).toEqual(["2"]);
  });
  it("keeps at most 10, newest first", () => {
    let list: QuickApplyEntry[] = [];
    for (let i = 0; i < 12; i++) list = addEntryTo(list, e(String(i), 1000 * (12 - i)), now);
    expect(list).toHaveLength(10);
    expect(list[0]?.pending_id).toBe("11");
  });
  it("ignores malformed rows", () => { expect(pruneEntries([{ pending_id: 1 }, "x", e("1")], now)).toHaveLength(1); });
  it("matches email case-insensitively", () => { expect(entriesForEmail([e("1", 0, "A@X.com"), e("2", 0, "b@x.com")], "a@x.com")).toHaveLength(1); });
  it("removes applied/already/closed/expired but keeps other accounts' entries", () => {
    const list = ["1", "2", "3", "4", "5", "6"].map(id => e(id));
    const left = remainingAfter(list, [
      { pending_id: "1", status: "applied" }, { pending_id: "2", status: "already_applied" }, { pending_id: "3", status: "closed" },
      { pending_id: "4", status: "expired" }, { pending_id: "5", status: "email_mismatch" }, { pending_id: "6", status: "not_found" },
    ]);
    expect(left.map(x => x.pending_id)).toEqual(["5", "6"]);
  });
});

describe("quick apply resume file", () => {
  it("accepts PDF and .docx up to 5 MB", () => {
    expect(validateResumeFile({ name: "cv.pdf", size: 5 * 1024 * 1024 })).toBeNull();
    expect(validateResumeFile({ name: "cv.DOCX", size: 10 })).toBeNull();
  });
  it("rejects other types and files over 5 MB", () => {
    expect(validateResumeFile({ name: "cv.doc", size: 10 })).toBe("Please upload a PDF or Word (.docx) file.");
    expect(validateResumeFile({ name: "cv.pdf", size: 5 * 1024 * 1024 + 1 })).toMatch(/5 MB/);
  });
});
