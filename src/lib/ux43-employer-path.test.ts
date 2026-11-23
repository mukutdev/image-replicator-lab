import { describe, expect, it, vi } from "vitest";
import { HEADCOUNT_CHOICES, HEADCOUNT_KEY, parseHeadcount, readHeadcount, saveHeadcount } from "./hiring-path";
import { adoptGuestDraft, employerDraftKey, GUEST_DRAFT_KEY, GUEST_RETURN_PATH, guestContinueTarget, hasGuestDraft } from "./guest-post";
import { sendHiringHeadcount } from "./db/hiring";
import { AiWriterMessage } from "./ai-job-writer";

function memory() {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe("How many employees?", () => {
  it("offers 1 to 10", () => { expect(HEADCOUNT_CHOICES).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); });
  it("saves the answer under ja_hiring_headcount; Skip saves nothing", () => {
    const s = memory();
    saveHeadcount(null, s);
    expect(s.m.size).toBe(0);
    saveHeadcount(4, s);
    expect(HEADCOUNT_KEY).toBe("ja_hiring_headcount");
    expect(readHeadcount(s)).toBe(4);
  });
  it("only accepts whole numbers from 1 to 10", () => {
    expect(parseHeadcount("10")).toBe(10);
    expect(parseHeadcount("0")).toBeUndefined();
    expect(parseHeadcount("11")).toBeUndefined();
    expect(parseHeadcount("2.5")).toBeUndefined();
  });
});

describe("headcount after sign-in", () => {
  it("is sent once, then forgotten; errors stay silent", async () => {
    const s = memory();
    vi.stubGlobal("window", { localStorage: s });
    s.setItem(HEADCOUNT_KEY, "3");
    const call = vi.fn().mockResolvedValue({ error: { message: "Please set up your company first" } });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await sendHiringHeadcount(call)).toBe(false);
    expect(call).toHaveBeenCalledExactlyOnceWith(3);
    expect(s.getItem(HEADCOUNT_KEY)).toBeNull();
    expect(await sendHiringHeadcount(call)).toBe(false);
    expect(call).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    vi.unstubAllGlobals();
  });
});

describe("guest job draft", () => {
  it("moves to the employer's own draft after sign-in, without losing it", () => {
    const s = memory();
    s.setItem(GUEST_DRAFT_KEY, '{"value":{"d":{"title":"Bookkeeper"}}}');
    expect(hasGuestDraft(s)).toBe(true);
    expect(adoptGuestDraft("u1", s)).toBe(true);
    expect(s.getItem(employerDraftKey("u1"))).toContain("Bookkeeper");
    expect(hasGuestDraft(s)).toBe(false);
  });
  it("keeps the guest draft if the copy fails", () => {
    const s = memory();
    s.setItem(GUEST_DRAFT_KEY, "draft");
    const failing = { ...s, setItem: () => { throw new Error("quota"); } };
    expect(adoptGuestDraft("u1", failing)).toBe(false);
    expect(s.getItem(GUEST_DRAFT_KEY)).toBe("draft");
  });
  it("employers continue on the final step; new employers set up their company first; others go as usual", () => {
    expect(guestContinueTarget({ guestDraft: true, employer: true, needsCompany: false })).toBe(GUEST_RETURN_PATH);
    expect(GUEST_RETURN_PATH).toBe("/employer/jobs/new?from=guest");
    expect(guestContinueTarget({ guestDraft: true, employer: true, needsCompany: true })).toBe("/setup-company");
    expect(guestContinueTarget({ guestDraft: true, employer: false, needsCompany: false })).toBeUndefined();
    expect(guestContinueTarget({ guestDraft: false, employer: true, needsCompany: false })).toBeUndefined();
  });
});

describe("AI writer limit", () => {
  it("keeps the 429 status so visitors see the message with a sign-in link", () => {
    const e = new AiWriterMessage("You've used AI 12 times this hour.", 429);
    expect(e.message).toBe("You've used AI 12 times this hour.");
    expect(e.status).toBe(429);
  });
});
