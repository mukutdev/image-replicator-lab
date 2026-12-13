// Shared cleaning helpers (same rules as ai-job-writer).
// Only these tags survive, with no attributes. Everything else is removed; text is escaped.
export const ALLOWED: Record<string, string> = { p: "p", strong: "strong", b: "strong", em: "em", i: "em", ul: "ul", ol: "ol", li: "li", br: "br" };
export const decode = (t: string) => t.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
export const escapeText = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function cleanHtml(input: string): string {
  input = input.replace(/\*\*([^*<>]{1,200}?)\*\*/g, "<strong>$1</strong>").replace(/__([^_<>]{1,200}?)__/g, "<strong>$1</strong>");
  const parts = input.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|iframe|object|embed|svg|math|template)[\s\S]*?<\/\1\s*>/gi, "").split(/(<\/?[a-zA-Z][^>]*>)/);
  let out = "";
  for (const part of parts) {
    const m = part.match(/^<(\/?)([a-zA-Z0-9]+)\b[^>]*>$/);
    if (m) {
      const tag = ALLOWED[m[2].toLowerCase()];
      if (!tag) continue;
      out += tag === "br" ? (m[1] ? "" : "<br>") : `<${m[1]}${tag}>`;
    } else {
      out += escapeText(decode(part));
    }
  }
  return out.replace(/<p>\s*<\/p>/g, "").replace(/\n{2,}/g, "\n").trim();
}
export const plain = (html: string) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
export const textLength = (html: string) => plain(html).length;

// Drops <li> items and <p> sentences that match a test, then tidies empty lists and orphan section labels.
export function dropMatching(html: string, test: (text: string) => boolean): string {
  let out = html.replace(/<li>([\s\S]*?)<\/li>/g, (m, inner: string) => (test(plain(inner)) ? "" : m));
  out = out.replace(/<p>([\s\S]*?)<\/p>/g, (m, inner: string) => {
    if (!test(plain(inner))) return m;
    if (/^\s*<strong>[^<]*<\/strong>\s*$/.test(inner)) return m; // a section label on its own
    const kept = inner.split(/(?<=[.!?])\s+/).filter((s: string) => !test(plain(s)));
    return kept.length ? `<p>${kept.join(" ")}</p>` : "";
  });
  out = out.replace(/<ul>\s*<\/ul>|<ol>\s*<\/ol>/g, "").replace(/<p>\s*<\/p>/g, "");
  // a label followed by another label (or nothing) has lost its content
  out = out.replace(/<p><strong>[^<]{1,40}<\/strong><\/p>(?=\s*(<p><strong>[^<]{1,40}<\/strong><\/p>|$))/g, "");
  return out.trim();
}

// Pay amounts ("$22", "22/hr", "50k a year", "25 per hour"). When the employer hides the salary,
// no amount may appear in the description, or "Hide salary" would not really hide it.
export const MONEY = /\$\s?\d|\b\d[\d,.]*\s?k?\s*(dollars\b|usd\b|\/\s?(hr|hour|yr|year|wk|week)\b|per\s+(hour|hr|year|yr|week|month)\b|an\s+hour\b|a\s+year\b)/i;
export const stripPay = (html: string) => dropMatching(html, (t) => MONEY.test(t));

// "Shomer Shabbos" (any spelling): never added by the AI on its own, but kept when the employer wrote it.
export const SHOMER = /shomer[\s-]*shab\w*/i;
export function shomerRule(input: string, html: string): string {
  const written = plain(input).match(SHOMER);
  if (!written) return dropMatching(html, (t) => SHOMER.test(t));
  if (SHOMER.test(plain(html))) return html;
  const word = written[0].replace(/\s+/g, " ");
  const li = `<li>${escapeText(word.charAt(0).toUpperCase() + word.slice(1))}</li>`;
  const req = /(<p><strong>Requirements:?<\/strong><\/p>\s*<ul>)/;
  if (req.test(html)) return html.replace(req, `$1${li}`);
  const section = `<p><strong>Requirements:</strong></p><ul>${li}</ul>`;
  const at = html.search(/<p><strong>(Schedule|Benefits)/);
  return at >= 0 ? html.slice(0, at) + section + html.slice(at) : html + section;
}

// Old plain-text descriptions ("- " bullets) become simple HTML so the editor can load them.
export function plainToHtml(t: string): string {
  if (/<(p|ul|ol|li|strong|em|br)\b/i.test(t)) return t;
  const blocks = t.split(/\n\s*\n/);
  return blocks.map((b) => {
    const lines = b.split("\n").map((l) => l.trim()).filter(Boolean);
    const bullets = lines.filter((l) => /^[-•*]\s+/.test(l));
    const head = lines.filter((l) => !/^[-•*]\s+/.test(l));
    let h = head.map((l) => /:$/.test(l) ? `<p><strong>${escapeText(l)}</strong></p>` : `<p>${escapeText(l)}</p>`).join("");
    if (bullets.length) h += "<ul>" + bullets.map((l) => `<li>${escapeText(l.replace(/^[-•*]\s+/, ""))}</li>`).join("") + "</ul>";
    return h;
  }).join("");
}
