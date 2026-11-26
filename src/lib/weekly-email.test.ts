import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { createWeeklyUnsubscriber, myWeeklyEmail, setMyWeeklyEmail, weeklyEmailKey } from "./weekly-email";

const token = "9d1f8a12-255a-4f7e-8db9-d14202753ab7";
beforeEach(() => rpc.mockReset());

describe("weekly unsubscribe", () => {
  it("rejects missing or non-UUID tokens without calling the RPC", async () => {
    const send = vi.fn();
    const unsubscribe = createWeeklyUnsubscriber(send);
    for (const invalid of [undefined, "", "not-a-uuid", "1234", `${token}extra`]) {
      expect(await unsubscribe(invalid)).toEqual({ ok: false });
    }
    expect(send).not.toHaveBeenCalled();
  });
  it("calls weekly_unsubscribe with _token only once on effect replay", async () => {
    rpc.mockResolvedValue({ data: { ok: true }, error: null });
    const unsubscribe = createWeeklyUnsubscriber();
    const first = unsubscribe(token);
    expect(unsubscribe(token)).toBe(first);
    expect(await first).toEqual({ ok: true });
    expect(await unsubscribe(token)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("weekly_unsubscribe", { _token: token });
  });
  it("preserves false returned by the RPC", async () => {
    rpc.mockResolvedValue({ data: { ok: false }, error: null });
    expect(await createWeeklyUnsubscriber()(token)).toEqual({ ok: false });
  });
  it("does not repeat failed unsubscribe calls", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Original RPC error" } });
    const unsubscribe = createWeeklyUnsubscriber();
    await expect(unsubscribe(token)).rejects.toThrow("Original RPC error");
    await expect(unsubscribe(token)).rejects.toThrow("Original RPC error");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});

describe("weekly email settings", () => {
  it("reads subscribed from my_weekly_email", async () => {
    rpc.mockResolvedValue({ data: { subscribed: true }, error: null });
    expect(await myWeeklyEmail()).toEqual({ subscribed: true });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("my_weekly_email");
  });
  it.each([true, false])("sends _on=%s and uses the returned preference", async (on) => {
    rpc.mockResolvedValue({ data: { subscribed: !on }, error: null });
    expect(await setMyWeeklyEmail(on)).toEqual({ subscribed: !on });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("set_my_weekly_email", { _on: on });
  });
  it("preserves read and write RPC error text", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Permission denied: original message" } });
    await expect(myWeeklyEmail()).rejects.toThrow("Permission denied: original message");
    await expect(setMyWeeklyEmail(false)).rejects.toThrow("Permission denied: original message");
  });
  it("keeps preferences in different account-scoped query keys", () => {
    expect(weeklyEmailKey("seeker-a")).toEqual(["weekly-email", "seeker-a"]);
    expect(weeklyEmailKey("seeker-a")).not.toEqual(weeklyEmailKey("employer-b"));
  });
});