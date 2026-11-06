import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));
import { QueryClient } from "@tanstack/react-query";
import { applyReadLocally, badgeLabel, notifKeys } from "./notifications";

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
