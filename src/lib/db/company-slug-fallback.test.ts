import { describe, expect, it } from "vitest";
import { nameKey, pickCompanyForSlug } from "./companies";

describe("company address fallback (Aron #4)", () => {
  const rows = [{ slug: "bhired-nyc-3d8b1b", name: "bhired nyc", live: 0 }, { slug: "bhired-ace49e", name: "Bhired", live: 12 }];
  it("normalises names and addresses", () => {
    expect(nameKey("bhired-nyc")).toBe("bhired nyc");
    expect(nameKey("bhired-ace49e")).toBe("bhired");
    expect(nameKey("Mai Placement")).toBe("mai placement");
  });
  it("sends /companies/bhired-nyc to the Bhired company that has live jobs", () => {
    expect(pickCompanyForSlug("bhired-nyc", rows)).toBe("bhired-ace49e");
    expect(pickCompanyForSlug("bhired", rows)).toBe("bhired-ace49e");
  });
  it("never guesses an unrelated or empty company", () => {
    expect(pickCompanyForSlug("bhiredx", rows)).toBeNull();
    expect(pickCompanyForSlug("bhired-nyc", [rows[0]!])).toBeNull();
  });
});
