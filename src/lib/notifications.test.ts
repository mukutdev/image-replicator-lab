import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));
import { QueryClient } from "@tanstack/react-query";
import { applyReadLocally, badgeLabel, notifKeys, snapshotNotifications, restoreNotifications, markNotificationsUnread } from "./notifications";
import { supabase } from "@/integrations/supabase/client";

describe("notification badge", () => {
  it("shows 9+ above nine and nothing at zero", () => {
    expect(badgeLabel(0)).toBeNull();
    expect(badgeLabel(9)).toBe("9");
    expect(badgeLabel(10)).toBe("9+");
  });
  it("clicking an unread item drops the badge at once", () => {
    const qc = new QueryClient();
    qc.setQueryData(notifKeys.count("u"), 3);
    qc.setQueryData(notifKeys.recent("u"), [{ id: "a", kind: "message", title: "t", read: false, created_at: "2026-01-01" }]);
    applyReadLocally(qc, "u", ["a"]);
    expect(qc.getQueryData(notifKeys.count("u"))).toBe(2);
    applyReadLocally(qc, "u", null);
    expect(qc.getQueryData(notifKeys.count("u"))).toBe(0);
  });
});

const row = (id: string, read: boolean) => ({ id, kind: "message", title: "Update", read, created_at: "2026-11-07" });

describe("notification read mutations", () => {
  it("marks unread across recent and paginated caches and increments only once", () => {
    const qc = new QueryClient();
    qc.setQueryData(notifKeys.count("u"), 2);
    qc.setQueryData(notifKeys.recent("u"), [row("a", true)]);
    const pageKey = [...notifKeys.all("u"), "page"];
    qc.setQueryData(pageKey, { pages: [[row("a", true)], [row("b", false)]], pageParams: [null, "before"] });
    applyReadLocally(qc, "u", ["a"], false);
    expect(qc.getQueryData(notifKeys.count("u"))).toBe(3);
    expect(qc.getQueryData(notifKeys.recent("u"))).toEqual([row("a", false)]);
    expect(qc.getQueryData(pageKey)).toEqual({ pages: [[row("a", false)], [row("b", false)]], pageParams: [null, "before"] });
  });
  it("reads a page-only notification and never drops the count below zero", () => {
    const qc = new QueryClient();
    qc.setQueryData(notifKeys.count("u"), 0);
    const key = [...notifKeys.all("u"), "page"];
    qc.setQueryData(key, { pages: [[row("a", false)]], pageParams: [null] });
    applyReadLocally(qc, "u", ["a"]);
    expect(qc.getQueryData(notifKeys.count("u"))).toBe(0);
    expect(qc.getQueryData(key)).toEqual({ pages: [[row("a", true)]], pageParams: [null] });
  });
  it("mark all reads every loaded page and sets the badge to zero", () => {
    const qc = new QueryClient();
    qc.setQueryData(notifKeys.count("u"), 12);
    qc.setQueryData(notifKeys.recent("u"), [row("a", false)]);
    const key = [...notifKeys.all("u"), "page"];
    qc.setQueryData(key, { pages: [[row("a", false)], [row("b", false)]], pageParams: [null, "before"] });
    applyReadLocally(qc, "u", null);
    expect(qc.getQueryData(notifKeys.count("u"))).toBe(0);
    expect(qc.getQueryData(key)).toEqual({ pages: [[row("a", true)], [row("b", true)]], pageParams: [null, "before"] });
  });
  it("restores list and badge after failure without touching another account", () => {
    const qc = new QueryClient();
    qc.setQueryData(notifKeys.count("u"), 1);
    qc.setQueryData(notifKeys.recent("u"), [row("a", false)]);
    qc.setQueryData(notifKeys.count("other"), 7);
    const snapshot = snapshotNotifications(qc, "u");
    applyReadLocally(qc, "u", null);
    restoreNotifications(qc, snapshot);
    expect(qc.getQueryData(notifKeys.count("u"))).toBe(1);
    expect(qc.getQueryData(notifKeys.recent("u"))).toEqual([row("a", false)]);
    expect(qc.getQueryData(notifKeys.count("other"))).toBe(7);
  });
  it("sends only the selected IDs to the existing unread RPC", async () => {
    vi.mocked(supabase.rpc).mockResolvedValueOnce({ data: null, error: null } as never);
    await markNotificationsUnread(["a"]);
    expect(supabase.rpc).toHaveBeenCalledWith("mark_notifications_unread", { _ids: ["a"] });
  });
});
