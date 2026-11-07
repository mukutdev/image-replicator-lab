/** Admin-only presentation rules; original records remain unchanged. */
export function countLabel(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function screeningMode(mode: string, media: string | null) {
  if (mode === "written") return "Written";
  if (mode === "ai" && media === "voice") return "AI voice";
  if (mode === "ai" && media === "video") return "AI video";
  return "—";
}

export function reviewTime(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return "—";
  const total = Math.max(0, Math.round(seconds));
  return total < 60 ? `${total} sec` : `${Math.floor(total / 60)} min ${total % 60} sec`;
}

export function maskLongNumbers(text: string) {
  return text.replace(/\d(?:[\d \-–—]*\d)?/g, run => {
    const digits = run.replace(/\D/g, "").length;
    if (digits < 6) return run;
    let remaining = digits - 4;
    return run.replace(/\d/g, digit => remaining-- > 0 ? "•" : digit);
  });
}