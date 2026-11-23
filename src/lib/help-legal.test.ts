import { describe, expect, it } from "vitest";
import { visibleFaqs } from "@/lib/help-faqs";
import { parseLegalDoc } from "@/lib/legal-doc";
import terms from "@/content/terms.md?raw";
import privacy from "@/content/privacy.md?raw";

describe("help page audiences", () => {
  const questions = (roles: string[]) => visibleFaqs(roles).flatMap((g) => g.items.map(([q]) => q));
  it("hides admin-only questions from visitors, job seekers and employers", () => {
    for (const roles of [[], ["candidate"], ["employer"]]) expect(questions(roles)).not.toContain("Where do I review messaging safety?");
    expect(questions([])).toContain("How do I post a job and when will it appear?");
  });
  it("shows admin questions to signed-in admins", () => {
    expect(questions(["admin"])).toContain("Where do I review messaging safety?");
  });
});

describe("terms and privacy files", () => {
  it("each file has a title and a Last updated date", () => {
    for (const src of [terms, privacy]) {
      const doc = parseLegalDoc(src);
      expect(doc.title).toBeTruthy();
      expect(doc.updated).toBeTruthy();
    }
  });
  it("reads headings, paragraphs and lists", () => {
    const doc = parseLegalDoc("Last updated: Jan 1, 2027\n\n# Terms\n\nIntro line one\nline two\n\n## Your account\n- One\n- Two\n");
    expect(doc).toEqual({ updated: "Jan 1, 2027", title: "Terms", blocks: [{ kind: "p", text: "Intro line one line two" }, { kind: "h2", text: "Your account" }, { kind: "ul", items: ["One", "Two"] }] });
  });
});
