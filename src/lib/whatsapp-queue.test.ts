import { describe, expect, it } from "vitest";
import { nextPostLine, nyTime } from "./whatsapp-queue";

const now = new Date("2027-01-01T13:00:00Z"); // Fri 8:00 AM New York

describe("WhatsApp queue wording", () => {
  it("shows New York time, today or a date", () => {
    expect(nyTime("2027-01-01T14:30:00Z", now)).toBe("Today at 9:30 AM");
    expect(nyTime("2027-01-03T14:30:00Z", now)).toBe("Sun, Jan 3 at 9:30 AM");
    expect(nyTime(null, now)).toBe("");
    expect(nyTime("not a date", now)).toBe("");
  });
  it("explains the next post", () => {
    expect(
      nextPostLine({ per_day: 0, next_send_at: null, sent_today_at: null, waiting: 3 }, now),
    ).toMatch(/monthly plan/);
    expect(
      nextPostLine({ per_day: 2, next_send_at: null, sent_today_at: null, waiting: 0 }, now),
    ).toMatch(/Nothing waiting/);
    expect(
      nextPostLine(
        { per_day: 2, next_send_at: "2027-01-01T14:30:00Z", sent_today_at: null, waiting: 3 },
        now,
      ),
    ).toBe("Next post: Today at 9:30 AM (New York time) · top 2 go out");
    expect(
      nextPostLine(
        { per_day: 2, next_send_at: null, sent_today_at: "2027-01-01T14:30:00Z", waiting: 3 },
        new Date("2027-01-01T20:00:00Z"),
      ),
    ).toBe("Posted today at 9:30 AM. Next post on the next posting day.");
    expect(
      nextPostLine({ per_day: 2, next_send_at: null, sent_today_at: null, waiting: 3 }, now),
    ).toMatch(/next posting day/);
  });
});
