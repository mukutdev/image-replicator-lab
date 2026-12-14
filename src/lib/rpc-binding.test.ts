import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Dec 14: `const call = supabase.rpc as ...` loses `this`, so every call fails with
// "undefined is not an object (evaluating 'this.rest')" (admin Custom prices). Keep calls bound.
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}

describe("supabase.rpc stays bound", () => {
  it("is never stored in a variable without .bind(supabase)", () => {
    const bad = files("src").filter((f) => /=\s*supabase\.rpc\s+as\b/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
