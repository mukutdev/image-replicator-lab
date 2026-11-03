import { describe, expect, it } from "vitest";
import { dayLabel, MESSAGE_MAX, newDay, previewText } from "./messaging";

describe("previewText", () => {
  it("prefixes my own last message with You:", () => {
    expect(previewText({ last_message_preview: "See you Thursday", last_from_me: true })).toBe("You: See you Thursday");
  });
  it("shows the other side's message as-is", () => {
    expect(previewText({ last_message_preview: "Sounds good", last_from_me: false })).toBe("Sounds good");
  });
  it("falls back when there is no preview", () => {
    expect(previewText({ last_message_preview: null, last_from_me: false })).toBe("No messages yet");
    expect(previewText({ last_message_preview: "  ", last_from_me: true })).toBe("No messages yet");
  });
});

describe("dayLabel", () => {
  const now = new Date("2026-11-03T12:00:00");
  it("labels today and yesterday", () => {
    expect(dayLabel("2026-11-03T08:00:00", now)).toBe("Today");
    expect(dayLabel("2026-11-02T23:00:00", now)).toBe("Yesterday");
  });
  it("uses a short date for older days", () => {
    expect(dayLabel("2026-10-24T10:00:00", now)).toBe("Oct 24");
    expect(dayLabel("2025-12-31T10:00:00", now)).toBe("Dec 31, 2025");
  });
});

describe("newDay", () => {
  it("starts a separator on the first message and on day changes", () => {
    expect(newDay(null, "2026-11-03T08:00:00")).toBe(true);
    expect(newDay("2026-11-02T23:59:00", "2026-11-03T00:01:00")).toBe(true);
    expect(newDay("2026-11-03T08:00:00", "2026-11-03T09:00:00")).toBe(false);
  });
});

describe("MESSAGE_MAX", () => {
  it("matches the server limit of 4000 characters", () => {
    expect(MESSAGE_MAX).toBe(4000);
  });
});
