import { describe, expect, it } from "vitest";
import { validFullName } from "./quick-apply";

describe("full name check (Aron #6)", () => {
  it("rejects one letter, numbers and single words", () => {
    for (const bad of ["A", "123", "Sarah", "Sarah 2", "a@b.com", "  ", "J0hn Smith"]) expect(validFullName(bad)).toBe(false);
  });
  it("accepts real two-part names, including accents, hyphens and apostrophes", () => {
    for (const ok of ["Sarah Cohen", "Mary-Jane O'Neil", "José García", "Yitzchok M. Klein", "  Leah   Gold  "]) expect(validFullName(ok)).toBe(true);
  });
});
