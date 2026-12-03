import { describe, expect, it, vi } from "vitest";
type Row = { id: string; post_type: string; published_at: string };
const state = vi.hoisted(() => ({ rows: [] as Row[], ranges: [] as number[][], badCount: false }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  let rows = [...state.rows]; let head = false;
  const done = () => ({ data: head ? null : rows, count: rows.length, error: null });
  const chain: Record<string, unknown> = {
    select: (_c: string, o?: { head?: boolean }) => { head = !!o?.head; return chain; },
    eq: (k: string, v: string) => { if (k === "post_type") rows = rows.filter(r => r.post_type === v); return chain; },
    neq: (k: string, v: string) => { if (k === "post_type") rows = rows.filter(r => r.post_type !== v); return chain; },
    gt: () => chain,
    order: () => chain,
    then: (res: (v: unknown) => unknown) => Promise.resolve(done()).then(res),
    range: async (a: number, b: number) => {
      state.ranges.push([a, rows.length]);
      if (a > 0 && a >= rows.length) return { data: null, count: state.badCount ? 1 : rows.length, error: { code: "PGRST103", message: "Requested range not satisfiable" } };
      return { data: rows.slice(a, b + 1), count: rows.length, error: null };
    },
  };
  return chain;
} } }));
import { listPublicJobs } from "./jobs";
const make = (featured: number, regular: number) => {
  state.ranges = [];
  state.rows = [
    ...Array.from({ length: featured }, (_, i) => ({ id: `f${i + 1}`, post_type: "featured", published_at: "" })),
    ...Array.from({ length: regular }, (_, i) => ({ id: `r${i + 1}`, post_type: "free", published_at: "" })),
  ];
};
describe("public job pagination", () => {
  it("featured 0, page 2 returns rows 21–36 of 36", async () => {
    make(0, 36);
    const res = await listPublicJobs({ page: 2 });
    expect(res.total).toBe(36);
    expect(res.rows.map(r => r.id)).toEqual(Array.from({ length: 16 }, (_, i) => `r${i + 21}`));
  });
  it("featured 3, page 2 starts with regular row 18", async () => {
    make(3, 33);
    const res = await listPublicJobs({ page: 2 });
    expect(res.rows[0]!.id).toBe("r18");
    expect(res.total).toBe(36);
  });
  it("never requests a range past the known count", async () => {
    make(3, 33);
    await listPublicJobs({ page: 2 });
    expect(state.ranges.every(([start, n]) => start === 0 || start! < n!)).toBe(true);
  });
  it("page past the end returns empty rows and the right total", async () => {
    make(0, 36);
    for (const sort of ["featured", "newest"] as const) {
      const res = await listPublicJobs({ page: 9, sort });
      expect(res).toEqual({ rows: [], total: 36 });
    }
  });
  it("PGRST103 never throws", async () => {
    make(0, 36);
    await expect(listPublicJobs({ page: 99, sort: "newest" })).resolves.toEqual({ rows: [], total: 36 });
  });
  it("UX-40b: past-end page keeps the real total even when the error response count is wrong", async () => {
    make(0, 36); state.badCount = true;
    try {
      for (const sort of ["featured", "newest"] as const) expect(await listPublicJobs({ page: 9, sort })).toEqual({ rows: [], total: 36 });
    } finally { state.badCount = false; }
  });
});
