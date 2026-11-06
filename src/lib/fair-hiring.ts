/** Free, local wording check for job ads. Never blocks posting; admin review still checks. */
const PATTERNS: RegExp[] = [
  /\bshomer(?:et)?\s+shabb?(?:os|at|es)\b/gi,
  /\bfrum\s+only\b/gi,
  /\bonly\s+frum\b/gi,
  /\bmust\s+be\s+(?:religious|frum|jewish|orthodox|married|single)\b/gi,
  /\b(?:girls?|guys?|salesman|salesmen|saleslady|salesladies|salesgirl|salesgirls)\b/gi,
  /\b(?:under|below|younger\s+than)\s+(?:the\s+age\s+of\s+)?\d{2}\b/gi,
  /\b(?:young|youthful)\b/gi,
];

export const FAIR_HIRING_NOTE = "Some wording may not be allowed in job ads. Please edit it before posting.";

/** Unique flagged phrases found in the given texts (case kept as written). */
export function findFairHiringIssues(...texts: string[]): string[] {
  const found = new Map<string, string>();
  for (const text of texts) {
    for (const re of PATTERNS) {
      for (const m of text.matchAll(re)) {
        const k = m[0].toLowerCase().replace(/\s+/g, " ");
        if (!found.has(k)) found.set(k, m[0]);
      }
    }
  }
  return [...found.values()];
}

/** Splits text into parts, marking flagged phrases for highlighting. */
export function highlightParts(text: string, phrases: string[]): { text: string; hit: boolean }[] {
  if (!phrases.length || !text) return [{ text, hit: false }];
  const esc = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"));
  const re = new RegExp(`(${esc.join("|")})`, "gi");
  return text.split(re).filter(Boolean).map((t) => ({ text: t, hit: re.test(t) && (re.lastIndex = 0, true) }));
}
