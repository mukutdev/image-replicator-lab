import { describe, expect, it } from "vitest";
import { packOffer, promoBreakdown } from "@/lib/payments";
import { groupTimelines } from "@/lib/application-stages";
import { removeUserMessage } from "@/lib/db/admin";
import { showPostJob } from "@/components/layout/PublicAccountMenu";

const prices = [
  { key: "post_standard", label: "Standard", cents: 8900, kind: "post" },
  { key: "pack_3", label: "3-post pack", cents: 22500, kind: "pack", quantity: 3 },
];

describe("pack maths from price_settings", () => {
  it("per post is pack price ÷ quantity", () => expect(packOffer(prices)?.perPostCents).toBe(7500));
  it("saving compares with quantity × Standard", () => expect(packOffer(prices)?.savingsCents).toBe(4200));
  it("no saving shown when the pack isn't cheaper", () => expect(packOffer([{ ...prices[0]!, cents: 7000 }, prices[1]!])?.savingsCents).toBe(0));
  it("null without a pack row", () => expect(packOffer([prices[0]!])).toBeNull());
});

describe("promo receipts", () => {
  it("no promo lines when discount is 0", () => expect(promoBreakdown({ amount_cents: 8900, discount_cents: 0 })).toBeNull());
  it("shows price, code and paid", () => expect(promoBreakdown({ amount_cents: 6900, list_cents: 8900, discount_cents: 2000, promo_code: "SAVE20" })).toEqual({ list: "$89.00", code: "SAVE20", discount: "−$20.00", paid: "$69.00" }));
  it("100% off is Paid $0.00", () => expect(promoBreakdown({ amount_cents: 0, list_cents: 8900, discount_cents: 8900, promo_code: "FREE" })?.paid).toBe("$0.00"));
});

describe("one timeline request grouped per application", () => {
  it("groups by application, oldest first", () => {
    const g = groupTimelines([
      { application_id: "a", to_status: "reviewed", first_at: "2026-11-05T00:00:00Z" },
      { application_id: "a", to_status: "applied", first_at: "2026-11-03T00:00:00Z" },
      { application_id: "b", to_status: "applied", first_at: "2026-11-01T00:00:00Z" },
    ]);
    expect(g.get("a")?.map((r) => r.status)).toEqual(["applied", "reviewed"]);
    expect(g.get("b")).toHaveLength(1);
  });
});

describe("remove user toast", () => {
  it("counts withdrawn applications and closed jobs", () => expect(removeUserMessage({ applications_withdrawn: 2, jobs_closed: 5, login_blocked: true })).toBe("User removed. 2 open applications withdrawn, 5 jobs closed."));
  it("adds the support note when sign-in block failed", () => expect(removeUserMessage({ applications_withdrawn: 0, jobs_closed: 1, login_blocked: false })).toContain("Sign-in block failed, please tell support."));
});

describe("Post your job free visibility", () => {
  const s = (roles: ("candidate" | "employer" | "admin")[]) => ({ userId: "u", email: "e", fullName: null, roles, suspended: false });
  it("signed out sees it", () => expect(showPostJob(null)).toBe(true));
  it("employer sees it", () => expect(showPostJob(s(["employer"]))).toBe(true));
  it("job seeker doesn't", () => expect(showPostJob(s(["candidate"]))).toBe(false));
  it("admin doesn't", () => expect(showPostJob(s(["admin", "employer"]))).toBe(false));
});
