export const RECORD_COUNTDOWN = 3;
export const PLAYBACK_SPEEDS = [1, 1.5, 2] as const;
export function recordingTime(elapsed: number, limit: number) {
  const remaining = Math.max(0, limit - elapsed);
  return { remaining, urgent: remaining <= 20, label: `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` };
}
export function transcriptSegments(text: string, quotes: string[]) {
  const ranges: { start: number; end: number }[] = [];
  const lower = text.toLocaleLowerCase();
  for (const quote of quotes) {
    const clean = quote.trim().replace(/^[“"']|[”"']$/g, "");
    if (!clean) continue;
    let from = 0;
    while (from < text.length) {
      const start = lower.indexOf(clean.toLocaleLowerCase(), from);
      if (start < 0) break;
      ranges.push({ start, end: start + clean.length });
      from = start + clean.length;
    }
  }
  ranges.sort((a, b) => a.start - b.start);
  const merged: typeof ranges = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push({ ...range });
  }
  const parts: { text: string; highlighted: boolean }[] = [];
  let cursor = 0;
  for (const range of merged) {
    if (range.start > cursor) parts.push({ text: text.slice(cursor, range.start), highlighted: false });
    parts.push({ text: text.slice(range.start, range.end), highlighted: true });
    cursor = range.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), highlighted: false });
  return parts;
}
