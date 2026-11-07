import { describe, expect, it } from "vitest";
import { maskLongNumbers, reviewTime } from "./admin-display";

describe("admin sensitive number masking", () => {
  it("masks SSNs while retaining only the last four digits and separators", () => {
    expect(maskLongNumbers("SSN 123-45-6789")).toBe("SSN •••-••-6789");
  });
  it("masks card and bank numbers with spaces or no separators", () => {
    expect(maskLongNumbers("Card 4111 1111 1111 1234; bank 1234567890")).toBe("Card •••• •••• •••• 1234; bank ••••••7890");
  });
  it("masks exactly six digits but leaves five digits and surrounding text intact", () => {
    expect(maskLongNumbers("123456 / 12345")).toBe("••3456 / 12345");
  });
});

describe("admin review duration", () => {
  it("formats seconds below a minute", () => expect(reviewTime(7)).toBe("7 sec"));
  it("splits minutes and remaining seconds", () => expect(reviewTime(65)).toBe("1 min 5 sec"));
  it("keeps missing duration distinct from zero", () => {
    expect(reviewTime(null)).toBe("—");
    expect(reviewTime(0)).toBe("0 sec");
  });
});