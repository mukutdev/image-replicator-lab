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
    const store: Record<string, string> = { "ja:draft:post-job:a": "1", "ja:draft:other": "2", keep: "3" };
    Object.defineProperty(store, "removeItem", { enumerable: false, value: (k: string) => { delete store[k]; } });
    (globalThis as { localStorage?: unknown }).localStorage = store;
    clearUserLocalStorage();
    expect(Object.keys(store)).toEqual(["keep"]);
  });
});
