import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/auth/AuthProvider", () => ({ useAuth: () => null }));
import { loadSignedInInfo, sessionInfoQuery } from "./auth";

const info = { userId: "u1", email: "a@b.c", fullName: null, roles: ["employer" as const], suspended: false };

describe("loadSignedInInfo", () => {
  it("retries once after a cancelled fetch and caches the result", async () => {
    const qc = new QueryClient();
    const load = vi.fn().mockRejectedValueOnce(new Error("CancelledError")).mockResolvedValueOnce(info);
    expect(await loadSignedInInfo(qc, "u1", load, 0)).toEqual(info);
    expect(load).toHaveBeenCalledTimes(2);
    expect(qc.getQueryData(sessionInfoQuery("u1").queryKey)).toEqual(info);
  });
  it("returns null after two failures so sign-in navigates home instead of erroring", async () => {
    const load = vi.fn().mockRejectedValue(new Error("x"));
    await expect(loadSignedInInfo(new QueryClient(), "u1", load, 0)).resolves.toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
  });
});
