import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { configureListCaches, connectRelatedInvalidation, currentQueryData, sameListPlaceholder, isPersistableQuery, isPublicQuery, PUBLIC_CACHE_KEY, PUBLIC_CACHE_MAX_AGE, queryDefaults, startPublicPersistence } from "./query-cache";

describe("navigation cache rules", () => {
  it("keeps public live settings across identity changes without persisting them", () => {
    for (const key of [["public", "category-tree"], ["public", "prices"], ["public", "referral-settings"]]) {
      expect(isPublicQuery(key)).toBe(true);
      expect(isPersistableQuery(key)).toBe(false);
    }
    expect(isPublicQuery(["public", "account"])).toBe(false);
  });
  it("uses 60 seconds fresh, 10 minutes retained and no window-focus refetch", () => {
    expect(queryDefaults).toEqual({ staleTime: 60_000, gcTime: 600_000, refetchOnWindowFocus: false });
  });
  it("persists public jobs and categories but never private data", () => {
    for (const key of [["public-job", "slug"], ["public-jobs", {}], ["public-facets"], ["home-jobs"]]) expect(isPersistableQuery(key)).toBe(true);
    for (const key of [["candidate", "applications"], ["employer", "jobs"], ["admin"], ["session-info"], ["profile"], ["resumes"], ["public-company"]]) expect(isPersistableQuery(key)).toBe(false);
    expect(PUBLIC_CACHE_MAX_AGE).toBe(1_800_000);
  });
  it("does not inherit placeholders across public routes", () => {
    const client = new QueryClient(); configureListCaches(client);
    expect(client.getQueryDefaults(["public-jobs"]).placeholderData).toBeUndefined();
    expect(client.getQueryDefaults(["public-job"]).placeholderData).toBeUndefined();
  });
  it("caches the single public count read for five minutes", () => {
    const client = new QueryClient(); configureListCaches(client);
    expect(client.getQueryDefaults(["public-facets"]).staleTime).toBe(300_000);
  });
  it("keeps previous rows only for the same list scope", () => {
    const rows = ["current search"];
    const placeholder = sameListPlaceholder<string[]>(["public-jobs", "search"]);
    expect(placeholder(rows, { queryKey: ["public-jobs", "search", { q: "new" }] })).toBe(rows);
    expect(placeholder(rows, { queryKey: ["public-jobs", "similar", "other-job"] })).toBeUndefined();
  });
  it("does not expose previous-filter numbers as current totals", () => {
    expect(currentQueryData({ data: { total: 12 }, isPlaceholderData: true })).toBeUndefined();
    expect(currentQueryData({ data: { total: 0 }, isPlaceholderData: false })).toEqual({ total: 0 });
  });
  it("restores only public data under 30 minutes old", () => {
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ savedAt: Date.now(), state: { queries: [
      { queryKey: ["public-job", "fresh"], queryHash: '["public-job","fresh"]', state: { status: "success", data: "public", dataUpdatedAt: Date.now() } },
      { queryKey: ["public-job", "old"], queryHash: '["public-job","old"]', state: { status: "success", data: "old", dataUpdatedAt: Date.now() - 1_800_001 } },
      { queryKey: ["admin"], queryHash: '["admin"]', state: { status: "success", data: "private", dataUpdatedAt: Date.now() } },
    ] } }), removeItem: vi.fn(), setItem: vi.fn() });
    const client = new QueryClient(); const stop = startPublicPersistence(client);
    expect(client.getQueryData(["public-job", "fresh"])).toBe("public");
    expect(client.getQueryData(["public-job", "old"])).toBeUndefined();
    expect(client.getQueryData(["admin"])).toBeUndefined(); stop(); client.clear(); vi.unstubAllGlobals();
  });
  it("invalidating a changed job refreshes public lists and related counts", async () => {
    const client = new QueryClient(); const stop = connectRelatedInvalidation(client);
    for (const key of [["employer", "jobs"], ["public-jobs"], ["home-jobs"], ["admin", "dashboard"]]) client.setQueryData(key, []);
    await client.invalidateQueries({ queryKey: ["employer"] });
    expect(client.getQueryState(["public-jobs"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["home-jobs"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["admin", "dashboard"])?.isInvalidated).toBe(true);
    stop(); client.clear();
  });
});