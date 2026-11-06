import { expect, it } from "vitest";
import { PLAYBACK_SPEEDS, RECORD_COUNTDOWN, recordingTime, transcriptSegments } from "./interview-presentation";
it("counts down three seconds before recording", () => expect(RECORD_COUNTDOWN).toBe(3));
it("warns in the final 20 seconds of a two-minute answer", () => {
  expect(recordingTime(99, 120)).toEqual({ remaining: 21, urgent: false, label: "0:21" });
  expect(recordingTime(100, 120)).toEqual({ remaining: 20, urgent: true, label: "0:20" });
  expect(recordingTime(0, 120).label).toBe("2:00");
});
it("offers the three requested playback speeds", () => expect(PLAYBACK_SPEEDS).toEqual([1, 1.5, 2]));
it("highlights quotes without interpreting transcript HTML", () => {
  const text = 'I led a team. </script>';
  const parts = transcriptSegments(text, ['led a team', 'a team']);
  expect(parts.filter(p => p.highlighted).map(p => p.text)).toEqual(['led a team']);
  expect(parts.map(p => p.text).join('')).toBe(text);
});
