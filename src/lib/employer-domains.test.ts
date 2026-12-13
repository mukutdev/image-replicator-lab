import { describe, expect, it } from "vitest";
import { cleanDomain } from "./employer-domains";

describe("cleanDomain", () => {
  it("keeps only the domain, lower case", () => {
    expect(cleanDomain(" BHiredNYC.com ")).toBe("bhirednyc.com");
    expect(cleanDomain("Yosef+ja@bhirednyc.com")).toBe("bhirednyc.com");
    expect(cleanDomain("https://www.bhirednyc.com/jobs?x=1")).toBe("bhirednyc.com");
  });
});
