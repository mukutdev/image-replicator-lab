import { describe, expect, it } from "vitest";
import { FACEBOOK_URL, INSTAGRAM_URL, validSocialUrl, WHATSAPP_NUMBER, whatsappChatLink } from "./contact";

describe("footer social destinations", () => {
  it("uses the official JobsAnytime pages", () => {
    expect(FACEBOOK_URL).toBe("https://www.facebook.com/jobsanytime");
    expect(INSTAGRAM_URL).toBe("https://www.instagram.com/jobsanytimeofficial");
    expect(validSocialUrl(FACEBOOK_URL)).toBe(FACEBOOK_URL);
    expect(validSocialUrl(INSTAGRAM_URL)).toBe(INSTAGRAM_URL);
  });
  it("accepts absolute HTTPS URLs", () => {
    expect(validSocialUrl("https://www.facebook.com/jobsanytime")).toBe("https://www.facebook.com/jobsanytime");
    expect(validSocialUrl("https://www.instagram.com/jobsanytime/")).toBe("https://www.instagram.com/jobsanytime/");
  });
  it("rejects empty or unsafe destinations", () => {
    for (const value of ["", "http://facebook.com", "javascript:alert(1)", "/instagram", "https://", "https:instagram.com", "https://user:password@example.com"]) {
      expect(validSocialUrl(value)).toBeNull();
    }
  });
});

describe("WhatsApp chat link", () => {
  it("is live: the configured number builds a chat link", () => {
    expect(WHATSAPP_NUMBER).not.toBe("");
    expect(whatsappChatLink()).toBe("https://wa.me/13292363223?text=Hi%20JobsAnytime");
  });
  it("stays hidden while no number is set", () => {
    expect(whatsappChatLink("")).toBeNull();
  });
  it("builds a wa.me link from digits only", () => {
    expect(whatsappChatLink("17325550100")).toBe("https://wa.me/17325550100?text=Hi%20JobsAnytime");
  });
  it("strips formatting from the number", () => {
    expect(whatsappChatLink("+1 (732) 555-0100")).toBe("https://wa.me/17325550100?text=Hi%20JobsAnytime");
  });
});
