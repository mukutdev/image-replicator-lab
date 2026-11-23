import { describe, expect, it } from "vitest";
import { relevanceJobOrder, titleMatchRank } from "@/lib/public-jobs";

const job = (title: string, published_at: string, post_type = "free") => ({ title, published_at, created_at: published_at, post_type });

describe("keyword search order", () => {
  it("ranks title matches above description-only matches", () => {
    expect(titleMatchRank("Senior Bookkeeper", "bookkeeper")).toBe(0);
    expect(titleMatchRank("Bookkeeping Assistant", "bookkeeper")).toBe(0);
    expect(titleMatchRank("Office Manager", "bookkeeper")).toBe(2);
  });

  it("puts title matches first, then newest, and does not pin Featured", () => {
    const jobs = [
      job("Office Manager", "2026-11-20T00:00:00Z", "featured"),
      job("Bookkeeper", "2026-11-01T00:00:00Z"),
      job("Senior Bookkeeper", "2026-11-10T00:00:00Z"),
    ];
    const sorted = [...jobs].sort(relevanceJobOrder("bookkeeper")).map((j) => j.title);
    expect(sorted).toEqual(["Senior Bookkeeper", "Bookkeeper", "Office Manager"]);
  });
});
