import { describe, expect, it } from "vitest";
import { whatsappOptinLink } from "./db/alerts";

describe("whatsappOptinLink (Dec 24 opt-in code)", () => {
  it("opens our WhatsApp with the code typed in", () => {
    expect(whatsappOptinLink("+1 (329) 236-3223", "4821")).toBe("https://wa.me/13292363223?text=JA%204821");
  });
});
