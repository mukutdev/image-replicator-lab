import { describe, expect, it } from "vitest";
import { homeBrowseSeed } from "./home-list-cache";
import type { PublicJob } from "./db/jobs";
describe("Home to browse cache reuse", () => {
  const home = { data: Array.from({ length: 20 }, (_, id) => ({ id: String(id) }) as PublicJob), dataUpdatedAt: 1000 };
  const counts = { data: { total: 30 }, dataUpdatedAt: 1000 };
  it("reuses only the matching unfiltered first page and real total", () => {
    expect(homeBrowseSeed(true, home, counts, 20, 1001).initialData).toEqual({ rows: home.data, total: 30 });
    expect(homeBrowseSeed(false, home, counts, 20, 1001)).toEqual({});
  });
  it("rejects stale or incomplete cards rather than showing wrong rows", () => {
    expect(homeBrowseSeed(true, home, counts, 20, 61000)).toEqual({});
    expect(homeBrowseSeed(true, { ...home, data: [] }, counts, 20, 1001)).toEqual({});
  });
});