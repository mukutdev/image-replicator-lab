import { describe, expect, it } from "vitest";
import { safeJsonLd } from "@/lib/job-jsonld";
import { clearUserLocalStorage } from "@/lib/auth";

describe("safeJsonLd", () => {
  it("never lets a title or company name close the script tag", () => {
    const evil = "</script><script>alert(1)</script>";
    const out = safeJsonLd({ title: evil, hiringOrganization: { name: evil } });
    const html = `<script type="application/ld+json">${out}</script>`;
    expect(html.match(/<\/script/gi)?.length).toBe(1);
    expect(out).not.toMatch(/[<>&]/);
    expect(JSON.parse(out).title).toBe(evil);
  });
});

describe("sign-out storage", () => {
  it("removes every ja:draft: key", () => {
    const store = new Map<string, string>([["ja:draft:post-job:a", "1"], ["ja:draft:other", "2"], ["keep", "3"]]);
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
    Object.defineProperty(ls, "keys", { enumerable: false, value: () => [...store.keys()] });
    const proxy = new Proxy(ls, { ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: (_t, k) => store.has(k as string) ? { enumerable: true, configurable: true, value: store.get(k as string) } : undefined });
    (globalThis as { localStorage?: unknown }).localStorage = proxy;
    clearUserLocalStorage();
    expect([...store.keys()]).toEqual(["keep"]);
  });
});
