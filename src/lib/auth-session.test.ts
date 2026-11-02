import { describe, expect, it, vi } from "vitest";
import type { Session } from "@supabase/supabase-js";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { createSessionStore } from "./auth-session";
const session = (id: string) => ({ user: { id }, access_token: id }) as Session;
describe("shared browser session", () => {
  it("reads a session once across simultaneous and repeat page requests", async () => {
    const read = vi.fn().mockResolvedValue(session("one"));
    const store = createSessionStore(read);
    await Promise.all([store.get(), store.get(), store.get()]);
    await store.get();
    expect(read).toHaveBeenCalledTimes(1);
  });
  it("updates identity on account switch and clears it on signout", async () => {
    const store = createSessionStore(async () => session("one"));
    await store.get(); store.set(session("two"));
    expect((await store.get())?.user.id).toBe("two");
    store.set(null); expect(await store.get()).toBeNull();
  });
  it("cannot restore an old session after signout during initialization", async () => {
    let resolve: ((value: Session) => void) | undefined;
    const store = createSessionStore(() => new Promise(r => { resolve = r; }));
    const pending = store.get(); store.set(null); resolve?.(session("old"));
    expect(await pending).toBeNull();
  });
  it("refreshes tokens without re-reading the user endpoint", async () => {
    const read = vi.fn().mockResolvedValue(session("one"));
    const store = createSessionStore(read); await store.get();
    store.set({ ...session("one"), access_token: "fresh" });
    expect((await store.get())?.access_token).toBe("fresh");
    expect(read).toHaveBeenCalledTimes(1);
  });
});