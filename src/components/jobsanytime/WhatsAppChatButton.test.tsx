import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The chat number is set on purpose in src/config/contact.ts, so the button's
// visibility is checked against a mocked config number instead of the real one.
const mockNumber = vi.hoisted(() => ({ current: "" }));

vi.mock("@/config/contact", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/config/contact")>();
  return {
    ...actual,
    get WHATSAPP_NUMBER() {
      return mockNumber.current;
    },
    whatsappChatLink: () => actual.whatsappChatLink(mockNumber.current),
  };
});

const { WhatsAppChatButton, whatsAppHiddenOn, hasStickyApplyBar } = await import("@/components/jobsanytime/WhatsAppChatButton");

describe("WhatsApp chat button", () => {
  beforeEach(() => {
    mockNumber.current = "";
  });

  it("shows the chat button when a number is set", () => {
    mockNumber.current = "+1 (845) 213-5591";
    const html = renderToStaticMarkup(<WhatsAppChatButton />);
    expect(html).toContain('href="https://wa.me/18452135591?text=Hi%20JobsAnytime"');
    expect(html).toContain('aria-label="Chat with JobsAnytime on WhatsApp"');
  });

  it("is hidden when the number is empty", () => {
    mockNumber.current = "";
    expect(renderToStaticMarkup(<WhatsAppChatButton />)).toBe("");
  });

  it("is not shown on the job posting form or sign-in pages", () => {
    mockNumber.current = "+1 (845) 213-5591";
    for (const path of ["/post-a-job", "/employer/jobs/new", "/login", "/signup"]) {
      expect(whatsAppHiddenOn(path)).toBe(true);
      expect(renderToStaticMarkup(<WhatsAppChatButton pathname={path} />)).toBe("");
    }
    expect(whatsAppHiddenOn("/jobs")).toBe(false);
    expect(whatsAppHiddenOn("/")).toBe(false);
  });

  it("sits above the sticky Apply bar only on a single job page", () => {
    expect(hasStickyApplyBar("/jobs/senior-bookkeeper")).toBe(true);
    expect(hasStickyApplyBar("/jobs")).toBe(false);
    expect(hasStickyApplyBar("/jobs/category/office")).toBe(false);
    expect(hasStickyApplyBar("/jobs/location/boro-park-ny")).toBe(false);
  });
});
