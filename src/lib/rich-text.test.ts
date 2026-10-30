import { describe, expect, it } from "vitest";
import { htmlToText, plainToHtml, sanitizeDescription, snippet, toEditorHtml } from "./rich-text";
import { validateJobForm } from "./employer-jobs";

describe("rich text descriptions", () => {
  it("converts old plain text: '- ' bullets, ':' bold, other lines paragraphs", () => {
    expect(plainToHtml("About us:\nWe sell.\n- Greet\n- Sell")).toBe("<p><strong>About us:</strong></p><p>We sell.</p><ul><li><p>Greet</p></li><li><p>Sell</p></li></ul>");
  });
  it("keeps HTML as is", () => expect(toEditorHtml("<p>Hi</p>")).toBe("<p>Hi</p>"));
  it("strips disallowed tags and all attributes", () => {
    expect(sanitizeDescription('<h1>T</h1><p class="x" onclick="a()">A <a href="x">l</a><script>bad()</script><b>b</b></p>')).toBe("T<p>A l<strong>b</strong></p>");
  });
  it("counts text, not tags, for the 30-character minimum", () => {
    const ok = { title: "Bookkeeper", category: "finance", employment: "Full-time", location: "Lakewood, NJ 08701", min: "40000", max: "50000" };
    expect(validateJobForm({ ...ok, description: "<p><strong>Short</strong></p><ul><li>x</li></ul>" }).description).toBe("Description must be at least 30 characters");
    expect(validateJobForm({ ...ok, description: "<p>Keep our books in order for a busy office.</p>" }).description).toBeUndefined();
  });
  it("rejects over 10,000 characters", () => {
    const ok = { title: "Bookkeeper", category: "finance", employment: "Full-time", location: "Lakewood, NJ 08701", min: "40000", max: "50000" };
    expect(validateJobForm({ ...ok, description: `<p>${"a".repeat(10001)}</p>` }).description).toMatch(/too long/);
  });
  it("snippet is plain text, about 160 chars", () => {
    expect(htmlToText("<p>A</p><ul><li>B</li></ul>")).toBe("A B");
    const s = snippet(`<p>${"word ".repeat(80)}</p>`);
    expect(s.length).toBeLessThanOrEqual(161);
    expect(s).not.toMatch(/</);
  });
});
