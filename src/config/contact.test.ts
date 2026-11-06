import { describe, expect, it } from "vitest";
import { WHATSAPP_NUMBER, whatsappChatLink } from "./contact";

describe("WhatsApp chat link", () => {
  it("is live: the configured number builds a chat link", () => {
    expect(WHATSAPP_NUMBER).not.toBe("");
    expect(whatsappChatLink()).toBe("https://wa.me/18452135591?text=Hi%20JobsAnytime");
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
