import { describe, expect, it } from "vitest";
import { FREE_CARD_SUBTITLE, FREE_INCLUDES, TRIAL_TITLE, hideSalaryAllowed, isFreePath, packSavingsCents, showTrialOption } from "./posting-choice";
import { CLIENT_LOGOS, logoAlt, logoSrc } from "@/config/client-logos";
import { HERO_BADGES, HERO_SUBHEAD } from "./home-copy";
import { QUICK_APPLY_TTL_MS } from "./quick-apply";
import { WHATSAPP_NUMBER, whatsappChatLink } from "@/config/contact";
import { PRICING, applyIncludes } from "@/config/plans";

describe("UX-51", () => {
  it("uses the new WhatsApp number", () => {
    expect(WHATSAPP_NUMBER).toBe("+13292363223");
    expect(whatsappChatLink()).toContain("https://wa.me/13292363223");
  });
  it("hero badges carry the new numbers as text", () => {
    expect(HERO_BADGES.seekers.value).toBe("20,000+");
    expect(`${HERO_BADGES.speed.value} ${HERO_BADGES.speed.label}`).toBe("10X faster hiring");
    expect(HERO_SUBHEAD).toBe("Your next job is already looking for you.");
  });
  it("logo alt text comes from the file name", () => {
    expect(logoAlt("eisenstein-realty.png")).toBe("Eisenstein Realty");
    expect(logoAlt("bh-photo.png")).toBe("B&H Photo");
    expect(logoSrc("fig.png")).toBe("/logos/fig.png");
    expect(CLIENT_LOGOS).toHaveLength(17);
  });
  it("trial option needs started and active", () => {
    expect(showTrialOption({ started: true, active: true })).toBe(true);
    expect(showTrialOption({ started: true, active: false })).toBe(false);
    expect(showTrialOption({ started: false, active: true })).toBe(false);
    expect(showTrialOption(null)).toBe(false);
    expect(TRIAL_TITLE).toBe("Free trial post — included in your 14-day trial (website only)");
  });
  it("3-pack saves $42 against three $89 posts", () => {
    expect(packSavingsCents(8900, { price_cents: 22500, quantity: 3 })).toBe(4200);
    expect(packSavingsCents(8900, null)).toBe(0);
  });
  it("free and trial can't hide salary and skip checkout", () => {
    expect(hideSalaryAllowed("free")).toBe(false);
    expect(hideSalaryAllowed("trial")).toBe(false);
    expect(hideSalaryAllowed(null)).toBe(false);
    expect(hideSalaryAllowed("standard")).toBe(true);
    expect(isFreePath("free")).toBe(true);
    expect(isFreePath("featured")).toBe(false);
    expect(FREE_INCLUDES[0]).toBe("Website listing only — no WhatsApp or email distribution.");
    expect(FREE_CARD_SUBTITLE).toBe("Website listing only — no WhatsApp or email distribution · Free");
  });
  it("paid includes come from price_settings", () => {
    applyIncludes([{ key: "post_standard", includes: ["A", " "] }, { key: "pack_3", includes: ["3 posts"] }, { key: "post_featured", includes: [] }]);
    expect(PRICING.posts.standard.includes).toEqual(["A"]);
    expect(PRICING.pack.includes).toEqual(["3 posts"]);
    expect(PRICING.posts.featured.includes.length).toBeGreaterThan(0);
  });
  it("saved Quick Apply entries last 30 days", () => {
    expect(QUICK_APPLY_TTL_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });
});
