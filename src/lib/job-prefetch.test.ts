import { afterEach, describe, expect, it, vi } from "vitest";
import { createJobPrefetch } from "./job-prefetch";
afterEach(() => vi.useRealTimers());
describe("job pointer intent", () => {
  it("waits 150ms before loading details", async () => {
    vi.useFakeTimers(); const fetch = vi.fn(async () => {}); const intent = createJobPrefetch(fetch);
    intent.schedule("bookkeeper"); await vi.advanceTimersByTimeAsync(149); expect(fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1); expect(fetch).toHaveBeenCalledExactlyOnceWith("bookkeeper");
  });
  it("cancels when the pointer leaves", async () => {
    vi.useFakeTimers(); const fetch = vi.fn(async () => {}); const intent = createJobPrefetch(fetch);
    intent.schedule("bookkeeper"); intent.cancel(); await vi.advanceTimersByTimeAsync(150); expect(fetch).not.toHaveBeenCalled();
  });
  it("never has two prefetch requests in flight", async () => {
    vi.useFakeTimers(); let finish: (() => void) | undefined;
    const fetch = vi.fn(() => new Promise<void>(resolve => { finish = resolve; })); const intent = createJobPrefetch(fetch);
    intent.schedule("one"); await vi.advanceTimersByTimeAsync(150);
    intent.schedule("two"); await vi.advanceTimersByTimeAsync(150); expect(fetch).toHaveBeenCalledTimes(1);
    finish?.(); await Promise.resolve(); await Promise.resolve();
    intent.schedule("three"); await vi.advanceTimersByTimeAsync(150); expect(fetch).toHaveBeenCalledTimes(2); finish?.();
  });
});