import DOMPurify from "dompurify";

export const ALLOWED_TAGS = ["p", "strong", "em", "ul", "ol", "li", "br"];
export const DESCRIPTION_MIN_TEXT = 30;
export const DESCRIPTION_MAX = 10000;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const isHtml = (s: string) => /<\/?(p|strong|em|b|i|ul|ol|li|br)\b[^>]*>/i.test(s);

/** Old plain text → editor HTML: "- " lines become bullets, lines ending ":" become bold paragraphs. */
export function plainToHtml(text: string): string {
  const out: string[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { out.push(`<ul>${list.map((l) => `<li><p>${esc(l)}</p></li>`).join("")}</ul>`); list = []; } };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith("- ")) { list.push(line.slice(2).trim()); continue; }
    flush();
    out.push(line.endsWith(":") ? `<p><strong>${esc(line)}</strong></p>` : `<p>${esc(line)}</p>`);
  }
  flush();
  return out.join("");
}

/** Anything stored → HTML for the editor. */
export const toEditorHtml = (s: string) => (!s ? "" : isHtml(s) ? s : plainToHtml(s));

/** Server-safe fallback: keep allowed tags only, drop every attribute. */
function regexSanitize(html: string) {
  return html
    .replace(/<(script|style|iframe|object|embed|template)[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/?([a-z0-9]+)\b[^>]*>/gi, (m, tag: string) => {
      const t = tag.toLowerCase().replace(/^b$/, "strong").replace(/^i$/, "em");
      if (!ALLOWED_TAGS.includes(t)) return "";
      if (t === "br") return "<br>";
      return m.startsWith("</") ? `</${t}>` : `<${t}>`;
    });
}

export function sanitizeDescription(html: string): string {
  if (typeof window !== "undefined" && DOMPurify.isSupported) {
    return DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR: [] });
  }
  return regexSanitize(html);
}

/** Pasted HTML (Word, Google Docs, websites) → only p, strong, em, ul, ol, li, br. */
export function sanitizePastedHtml(html: string): string {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(style|script|head|title|xml|meta)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/<(h[1-6]|div|blockquote|tr|section|article|header|footer)\b[^>]*>/gi, "<p>")
    .replace(/<\/(h[1-6]|div|blockquote|tr|section|article|header|footer)>/gi, "</p>")
    .replace(/<\/t[dh]>/gi, " ");
  return sanitizeDescription(cleaned).replace(/<p>\s*<\/p>/g, "");
}

/** Display HTML for any stored description (plain text converted first). */
export const descriptionHtml = (s: string) => sanitizeDescription(toEditorHtml(s ?? ""));

/** Plain text of a description (for counts, snippets, meta). */
export function htmlToText(s: string): string {
  if (!s) return "";
  if (!isHtml(s)) return s.replace(/\s+/g, " ").trim();
  return s
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|li)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function snippet(s: string, n = 160) {
  const t = htmlToText(s);
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > n * 0.6 ? cut.slice(0, sp) : cut).trimEnd()}…`;
}
