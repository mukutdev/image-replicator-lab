import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "npm:pdf-lib@1.17.1";
import fontkit from "npm:@pdf-lib/fontkit@1.1.1";

// ---- AI models (Dec 13, 2026): one shared setting, private.app_settings 'ai_models', read through ai_model_chain().
// First model = main, the rest = automatic backups. Swap models there; no code change. Built-in list if the setting can't be read.
const AI_FALLBACK = ["gpt-6-luna", "gpt-6.1-terra"];
async function aiModels(task = "default"): Promise<string[]> {
  try {
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const r = await fetch(`${url}/rest/v1/rpc/ai_model_chain`, { method: "POST", headers: { apikey: key!, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ _task: task }), signal: AbortSignal.timeout(3000) });
    const m = r.ok ? await r.json() : null;
    if (Array.isArray(m) && m.length && m.every((x) => typeof x === "string" && x)) return m;
  } catch { /* use the built-in list */ }
  return AI_FALLBACK;
}
/** Fits a chat-completions body to the model. gpt-4.x: temperature as given. Newer models: no temperature, max_completion_tokens, reasoning_effort "none" (fast). */
function aiParams(model: string, body: Record<string, unknown>): Record<string, unknown> {
  const b: Record<string, unknown> = { ...body, model };
  if (/^(openai\/)?gpt-4/.test(model)) { delete b.reasoning_effort; return b; }
  delete b.temperature;
  if (b.max_tokens != null) { b.max_completion_tokens = Math.max(Number(b.max_tokens) * 2, 800); delete b.max_tokens; }
  if (b.reasoning_effort == null || b.reasoning_effort === "minimal") b.reasoning_effort = "none";
  return b;
}

// AI resume builder for job seekers (signed in, own data only).
//   { action: "draft", answers }                   -> { ok, content, ai_left }        AI writes a resume from simple answers (not saved)
//   { action: "improve", target, index?, content } -> { ok, content, tips, ai_left }  whole resume or one section (not saved)
//   { action: "export_pdf", use_as_profile }       -> { ok, url, pages, scale, ... }  renders the SAVED resume (template, font, colour) to PDF
//   { action: "preview_pdf", content }             -> { ok, pdf_base64, pages, scale } the exact PDF for the live preview (not saved)
// Cost control: section improves send/return only that section; headline/skills use the smallest model;
// the same request again within 7 days is answered from cache for free; 25 AI uses per person per day.
// v13 (Dec 6): draft answers may include tone (up to 3 voices), detail (concise/balanced/detailed) and
// extra ("anything else": volunteer work, a gap or career change) — Aron's request to match other builders.
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const AI_PER_DAY = 25;
const PDF_PER_HOUR = 20;
const PRICE: Record<string, [number, number]> = { // USD per 1M tokens [in, out]
  "gpt-6-luna": [0.1, 0.5], "gpt-6.1-terra": [1.0, 5.0], "gpt-4.1-mini": [0.4, 1.6], "gpt-4.1-nano": [0.1, 0.4], "gpt-5-mini": [0.25, 2.0], "gpt-5-nano": [0.05, 0.4],
};
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const previewHits = new Map<string, number[]>();
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

const RULES = `You help job seekers on JobsAnytime write an honest, professional US-style resume in English.
Rules (always):
- Use ONLY facts the person gave. Never invent employers, job titles, dates, degrees, schools, certifications, tools, numbers, percentages or results. If something is missing, leave it empty.
- You may reword their facts into clear, professional resume language: start bullets with a strong action verb. TENSE: if a job has current = true, every bullet for it uses PRESENT tense ("Answer", "Schedule", "Manage"); all other jobs use past tense. No "I", no filler words like "passionate", "dynamic", "hard-working", "results-driven".
- Keep numbers exactly as given; do not add new ones.
- Each bullet one line idea, under 25 words. 2 to 5 bullets per job when the facts allow; fewer if they gave little.
- Summary: 2 to 3 sentences about their experience and strengths, using only their facts.
- Skills: concrete skills and tools they mentioned (Title Case, no duplicates, no soft-skill filler), up to 20.
- Never include or ask for: age, birth date, gender, marital status, children or family, religion or religious observance, ethnicity, nationality, immigration status, health or disability, photo, SSN, salary or pay.
- Keep names of schools, companies and places exactly as written.
- Headline: their professional title only, 2 to 6 words (e.g. "Bookkeeper and Office Manager"). No adjectives, no sentences.
- If something is already good, keep it as it is. Do not change words just to change them.`;
const TIPS = `- tips: up to 3 short, specific suggestions of FACTS the person could add themselves (e.g. "Add how many people you supervised at Midwood Realty"). Never suggest personal details. Empty list if nothing useful.`;
const TONES: Record<string, string> = {
  professional: "professional and clear", confident: "confident", results: "results-focused (lead with outcomes they gave)",
  leadership: "leadership-focused (people, ownership and decisions they mentioned)", technical: "technical (tools and methods they mentioned)",
  warm: "warm and approachable",
};

const str = { type: "string" }, strArr = { type: "array", items: { type: "string" } };
const obj = (name: string, props: Record<string, unknown>) => ({
  name, strict: true, schema: { type: "object", additionalProperties: false, required: Object.keys(props), properties: props },
});
const EXP_ITEM = { type: "object", additionalProperties: false, required: ["title", "company", "location", "start", "end", "current", "bullets"],
  properties: { title: str, company: str, location: str, start: str, end: str, current: { type: "boolean" }, bullets: strArr } };
const EDU_ITEM = { type: "object", additionalProperties: false, required: ["school", "degree", "field", "start", "end", "notes"],
  properties: { school: str, degree: str, field: str, start: str, end: str, notes: str } };
const SCHEMA = {
  draft: obj("resume_draft", { headline: str, summary: str, experience: { type: "array", items: EXP_ITEM }, education: { type: "array", items: EDU_ITEM }, skills: strArr, languages: strArr, certifications: strArr }),
  all: obj("improve_all", { headline: str, summary: str, experience_bullets: { type: "array", items: strArr }, skills: strArr, tips: strArr }),
  summary: obj("improve_summary", { summary: str, tips: strArr }),
  headline: obj("improve_headline", { headline: str }),
  skills: obj("improve_skills", { skills: strArr }),
  experience: obj("improve_job", { bullets: strArr, tips: strArr }),
};

type Usage = { model: string; tokens_in: number; tokens_out: number; cost_usd: number };
async function callAI(system: string, user: string, schema: unknown, models: string[], maxTokens = 2000): Promise<{ result: any; usage: Usage }> {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("ai_key_missing");
  let lastErr = "";
  for (const model of models) {
    const body: Record<string, unknown> = {
      model, messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: { type: "json_schema", json_schema: schema }, max_completion_tokens: maxTokens,
    };
    Object.assign(body, aiParams(model, { ...body, temperature: 0.3 }));
    let res: Response;
    try {
      res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body), signal: AbortSignal.timeout(55_000),
      });
    } catch (e) { lastErr = `${model} ${String((e as Error)?.name ?? e)}`; continue; }
    if (!res.ok) { lastErr = `${model} ${res.status}: ${(await res.text()).slice(0, 200)}`; console.warn("ai fallback", lastErr); continue; }
    const data = await res.json();
    try {
      const result = JSON.parse(data?.choices?.[0]?.message?.content);
      const tin = Number(data?.usage?.prompt_tokens ?? 0), tout = Number(data?.usage?.completion_tokens ?? 0);
      const p = PRICE[model] ?? [1.0, 5.0];
      return { result, usage: { model, tokens_in: tin, tokens_out: tout, cost_usd: Math.round(((tin * p[0] + tout * p[1]) / 1e6) * 1e6) / 1e6 } };
    } catch { lastErr = `${model} bad json`; }
  }
  throw new Error(lastErr || "ai_failed");
}
async function sha(text: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- small helpers ----------
const s = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const arr = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v : []).map((x) => s(x, max)).filter(Boolean).slice(0, n);
const PAY = /\b(salary|wages?|hourly rate|compensation|paycheck|pay rate)\b|\$\s?\d[\d,.]*\s?k?\s*(?:\/|per)\s*(?:hr|hour|wk|week|mo|month|yr|year)\b/i;
const noPay = (xs: string[]) => xs.filter((x) => !PAY.test(x));
const SMALL = new Set(["and", "or", "of", "the", "a", "an", "in", "at", "for", "to", "on", "&"]);
const tidyCase = (t: string) => t && t === t.toLowerCase() && /[a-z]/.test(t)
  ? t.split(" ").map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ") : t;
const uniq = (xs: string[]) => { const seen = new Set<string>(); return xs.filter((x) => { const k = x.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); };
const TEMPLATES = ["classic", "modern", "executive"];
const ACCENTS: Record<string, [number, number, number]> = {
  blue: [29, 78, 216], teal: [15, 118, 110], green: [21, 128, 61], navy: [30, 58, 138], burgundy: [159, 18, 57], charcoal: [51, 65, 85],
};

const FONTS = ["helvetica", "times", "inter", "lato", "merriweather", "source-serif"];
const WEB_FONTS: Record<string, string> = { inter: "inter", lato: "lato", merriweather: "merriweather", "source-serif": "source-serif-4" };
const fontCache = new Map<string, Uint8Array>();
async function webFont(id: string, weight: 400 | 700, style: "normal" | "italic"): Promise<Uint8Array | null> {
  const pkg = WEB_FONTS[id]; if (!pkg) return null;
  const url = `https://cdn.jsdelivr.net/npm/@fontsource/${pkg}@5.1.0/files/${pkg}-latin-${weight}-${style}.woff`;
  if (fontCache.has(url)) return fontCache.get(url)!;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const b = await woffToSfnt(new Uint8Array(await r.arrayBuffer())); fontCache.set(url, b); return b;
  } catch { return null; }
}
// WOFF -> plain TTF/OTF once per font (native unzip), so each render doesn't decompress it again.
async function woffToSfnt(w: Uint8Array): Promise<Uint8Array> {
  const v = new DataView(w.buffer, w.byteOffset, w.byteLength);
  if (v.getUint32(0) !== 0x774f4646) return w; // not WOFF
  const n = v.getUint16(12);
  const tables: { tag: number; sum: number; data: Uint8Array }[] = [];
  for (let i = 0; i < n; i++) {
    const e = 44 + i * 20;
    const off = v.getUint32(e + 4), comp = v.getUint32(e + 8), orig = v.getUint32(e + 12);
    let data = w.subarray(off, off + comp);
    if (comp < orig) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
    tables.push({ tag: v.getUint32(e), sum: v.getUint32(e + 16), data });
  }
  let size = 12 + 16 * n; for (const t of tables) size += (t.data.length + 3) & ~3;
  const out = new Uint8Array(size), o = new DataView(out.buffer);
  let es = 0; while (2 ** (es + 1) <= n) es++;
  o.setUint32(0, v.getUint32(4)); o.setUint16(4, n); o.setUint16(6, 16 * 2 ** es); o.setUint16(8, es); o.setUint16(10, n * 16 - 16 * 2 ** es);
  let pos = 12 + 16 * n;
  tables.forEach((t, i) => {
    const r = 12 + i * 16;
    o.setUint32(r, t.tag); o.setUint32(r + 4, t.sum); o.setUint32(r + 8, pos); o.setUint32(r + 12, t.data.length);
    out.set(t.data, pos); pos += (t.data.length + 3) & ~3;
  });
  return out;
}
// Named colour or "#rrggbb"; very light colours are darkened until they reach 3:1 contrast on white.
function accentRgb(accent: string): [number, number, number] {
  let c: [number, number, number] = Object.hasOwn(ACCENTS, accent) ? ACCENTS[accent] : ACCENTS.blue;
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(accent || "");
  if (m) c = [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  const lum = (x: [number, number, number]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(x[0]) + 0.7152 * f(x[1]) + 0.0722 * f(x[2]); };
  for (let i = 0; i < 20 && 1.05 / (lum(c) + 0.05) < 3; i++) c = [Math.round(c[0] * 0.9), Math.round(c[1] * 0.9), Math.round(c[2] * 0.9)];
  return c;
}
function b64(bytes: Uint8Array) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); }

// deno-lint-ignore no-explicit-any
type Content = Record<string, any>;
function normalize(c: Content): Content {
  return {
    template: TEMPLATES.includes(c?.template) ? c.template : "classic",
    accent: Object.hasOwn(ACCENTS, String(c?.accent)) || /^#[0-9a-f]{6}$/i.test(String(c?.accent ?? "")) ? c.accent : "blue",
    font: FONTS.includes(c?.font) ? c.font : null,
    fit_one_page: c?.fit_one_page !== false,
    name: s(c?.name, 100), headline: s(c?.headline, 120), email: s(c?.email, 160), phone: s(c?.phone, 40), location: s(c?.location, 100),
    links: arr(c?.links, 3, 200), summary: s(c?.summary, 1500),
    // deno-lint-ignore no-explicit-any
    experience: (Array.isArray(c?.experience) ? c.experience : []).slice(0, 15).map((e: any) => ({
      title: s(e?.title, 100), company: s(e?.company, 120), location: s(e?.location, 100), start: s(e?.start, 30), end: s(e?.end, 30),
      current: !!e?.current, bullets: noPay(arr(e?.bullets, 8, 300)),
    })),
    // deno-lint-ignore no-explicit-any
    education: (Array.isArray(c?.education) ? c.education : []).slice(0, 8).map((e: any) => ({
      school: s(e?.school, 150), degree: s(e?.degree, 150), field: s(e?.field, 100), start: s(e?.start, 30), end: s(e?.end, 30), notes: s(e?.notes, 300),
    })),
    skills: uniq(arr(c?.skills, 40, 60)), languages: uniq(arr(c?.languages, 10, 40)), certifications: uniq(arr(c?.certifications, 20, 120)),
  };
}

// ---------- PDF ----------
const WIN_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const preClean = (t: string) => String(t ?? "")
  .replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/[−]/g, "-").replace(/\s*[→⇒➝➔]\s*/g, " – ")
  .replace(/…/g, "...").replace(/[   ]/g, " ").replace(/[​-‏﻿]/g, "");
const pdfSafe = (t: string) => preClean(t).split("").filter((ch) => { const c = ch.charCodeAt(0); return (c >= 32 && c <= 126) || (c >= 160 && c <= 255) || WIN_EXTRA.includes(ch); }).join("");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtDate(d: string) {
  const m = /^(\d{4})-(\d{1,2})$/.exec((d || "").trim());
  if (m) { const mi = Number(m[2]) - 1; return mi >= 0 && mi < 12 ? `${MONTHS[mi]} ${m[1]}` : m[1]; }
  return (d || "").trim();
}
function dateRange(start: string, end: string, current = false) {
  const a = fmtDate(start), b = current ? "Present" : fmtDate(end);
  return a && b ? `${a} – ${b}` : a || b;
}

const W = 612, H = 792;
type Fonts = { reg: PDFFont; bold: PDFFont; ital: PDFFont };
function wrap(text: string, font: PDFFont, size: number, width: number) {
  const words = pdfSafe(text).split(/\s+/).filter(Boolean);
  const lines: string[] = []; let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(t, size) <= width) { line = t; continue; }
    if (line) lines.push(line);
    let word = w;
    while (font.widthOfTextAtSize(word, size) > width) {
      let i = word.length; while (i > 1 && font.widthOfTextAtSize(word.slice(0, i), size) > width) i--;
      lines.push(word.slice(0, i)); word = word.slice(i);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

// A column that flows across pages (the Modern template has two of them).
class Column {
  page = 0;
  constructor(public x: number, public w: number, public y: number, public top: number, public bottom: number, private pageAt: (i: number) => PDFPage) {}
  get p() { return this.pageAt(this.page); }
  need(h: number) { if (this.y - h < this.bottom) { this.page++; this.pageAt(this.page); this.y = this.top; } }
  draw(t: string, x: number, size: number, font: PDFFont, color: RGB) { this.p.drawText(pdfSafe(t), { x, y: this.y, size, font, color }); }
  para(t: string, size: number, font: PDFFont, color: RGB, lh: number, opts: { indent?: number; center?: boolean } = {}) {
    const ind = opts.indent ?? 0;
    for (const l of wrap(t, font, size, this.w - ind)) {
      this.need(lh);
      const x = opts.center ? this.x + (this.w - font.widthOfTextAtSize(l, size)) / 2 : this.x + ind;
      this.draw(l, x, size, font, color); this.y -= lh;
    }
  }
  right(t: string, size: number, font: PDFFont, color: RGB) {
    const safe = pdfSafe(t); const w = font.widthOfTextAtSize(safe, size);
    this.p.drawText(safe, { x: this.x + this.w - w, y: this.y, size, font, color });
  }
  rule(color: RGB, thick = 0.8) { this.p.drawLine({ start: { x: this.x, y: this.y }, end: { x: this.x + this.w, y: this.y }, thickness: thick, color }); }
  bullets(items: string[], f: Fonts, size: number, color: RGB, lh: number, mark = "•") {
    for (const b of items) {
      wrap(b, f.reg, size, this.w - 13).forEach((l, i) => {
        this.need(lh);
        if (i === 0) this.draw(mark, this.x + 2, size, f.reg, color);
        this.draw(l, this.x + 13, size, f.reg, color); this.y -= lh;
      });
    }
  }
}

function jobBlock(col: Column, e: Content, f: Fonts, ink: RGB, body: RGB, muted: RGB, mark: string, narrow = false) {
  col.need(42);
  const dates = dateRange(e.start, e.end, e.current);
  const title = e.title || e.company || "";
  const sub = [e.title ? e.company : "", e.location].filter(Boolean).join(" · ").replace(/·/g, "|");
  if (!narrow) {
    const dw = dates ? f.reg.widthOfTextAtSize(pdfSafe(dates), 9.5) + 12 : 0;
    wrap(title, f.bold, 10.5, col.w - dw).forEach((l, i) => { col.need(14); col.draw(l, col.x, 10.5, f.bold, ink); if (i === 0 && dates) col.right(dates, 9.5, f.reg, muted); col.y -= 14; });
    if (sub) col.para(sub, 9.5, f.reg, muted, 13);
  } else {
    col.para(title, 10.5, f.bold, ink, 14);
    const line = [sub, dates].filter(Boolean).join("  |  ");
    if (line) col.para(line, 9, f.reg, muted, 12.5);
  }
  col.y -= 2;
  col.bullets(e.bullets ?? [], f, 10, body, 13.5, mark);
  col.y -= 8;
}
function eduBlock(col: Column, e: Content, f: Fonts, ink: RGB, body: RGB, muted: RGB, narrow = false) {
  col.need(28);
  const head = [e.degree, e.field].filter(Boolean).join(", ") || e.school;
  const dates = dateRange(e.start, e.end);
  if (!narrow && dates) {
    const dw = f.reg.widthOfTextAtSize(pdfSafe(dates), 9.5) + 12;
    wrap(head, f.bold, 10.5, col.w - dw).forEach((l, i) => { col.need(14); col.draw(l, col.x, 10.5, f.bold, ink); if (i === 0) col.right(dates, 9.5, f.reg, muted); col.y -= 14; });
  } else col.para(head, narrow ? 9.5 : 10.5, f.bold, ink, narrow ? 12.5 : 14);
  if (head !== e.school && e.school) col.para(e.school, 9, f.reg, muted, 12.5);
  if (narrow && dates) col.para(dates, 9, f.reg, muted, 12.5);
  if (e.notes) col.para(e.notes, 9, f.reg, body, 12.5);
  col.y -= 6;
}

// Measuring text with a web font runs full text shaping each time (slow on the server).
// Cache each character's width once per font and add them up instead (kerning ignored: < 1% difference).
// Skip OpenType extras (ligatures, contextual swaps, kerning): plain letters, far less CPU per line.
const PLAIN = Object.fromEntries(["liga", "clig", "calt", "rlig", "rclt", "ccmp", "locl", "kern", "mark", "mkmk", "curs", "rvrn", "dlig", "ss01", "ss02", "cv01"].map((f) => [f, false]));
const charWidths = new Map<string, Map<string, number>>();
function fastWidths(font: PDFFont, key: string): PDFFont {
  const orig = font.widthOfTextAtSize.bind(font);
  let cw = charWidths.get(key); if (!cw) { cw = new Map(); charWidths.set(key, cw); }
  const m = cw;
  font.widthOfTextAtSize = (text: string, size: number) => {
    let w = 0;
    for (const ch of text) { let v = m.get(ch); if (v === undefined) { v = orig(ch, 1000); m.set(ch, v); } w += v; }
    return (w * size) / 1000;
  };
  return font;
}

async function loadFonts(doc: PDFDocument, id: string): Promise<Fonts> {
  if (WEB_FONTS[id]) {
    const [r, b, i] = await Promise.all([webFont(id, 400, "normal"), webFont(id, 700, "normal"), webFont(id, 400, "italic")]);
    if (r && b && i) {
      doc.registerFontkit(fontkit);
      return {
        reg: fastWidths(await doc.embedFont(r, { subset: true, features: PLAIN }), `${id}-r`),
        bold: fastWidths(await doc.embedFont(b, { subset: true, features: PLAIN }), `${id}-b`),
        ital: fastWidths(await doc.embedFont(i, { subset: true, features: PLAIN }), `${id}-i`),
      };
    }
    id = ["merriweather", "source-serif"].includes(id) ? "times" : "helvetica"; // font CDN unreachable: closest built-in font
  }
  return id === "times"
    ? { reg: await doc.embedFont(StandardFonts.TimesRoman), bold: await doc.embedFont(StandardFonts.TimesRomanBold), ital: await doc.embedFont(StandardFonts.TimesRomanItalic) }
    : { reg: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold), ital: await doc.embedFont(StandardFonts.HelveticaOblique) };
}

// "Fit on one page": shrink evenly (down to 85%) until it fits; otherwise use the normal size over 2+ pages.
async function renderFitted(c: Content): Promise<{ bytes: Uint8Array; pages: number; scale: number }> {
  const first = await renderPdf(c, 1);
  if (!c.fit_one_page || first.pages === 1) return { ...first, scale: 1 };
  for (const s of [0.95, 0.91, 0.88, 0.85]) {
    const r = await renderPdf(c, s);
    if (r.pages === 1) return { ...r, scale: s };
  }
  return { ...first, scale: 1 };
}

async function renderPdf(c: Content, scale = 1): Promise<{ bytes: Uint8Array; pages: number }> {
  const W = 612 / scale, H = 792 / scale; // lay out on a larger sheet, then shrink it to Letter size
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(`${c.name || "Resume"} - Resume`)); doc.setProducer("JobsAnytime"); doc.setCreator("JobsAnytime resume builder");
  const serif = c.template === "executive";
  const f = await loadFonts(doc, c.font ?? (serif ? "times" : "helvetica"));
  const [ar, ag, ab] = accentRgb(c.accent);
  const finish = async () => {
    if (scale !== 1) for (const pg of doc.getPages()) { pg.scaleContent(scale, scale); pg.setSize(612, 792); }
    return { bytes: await doc.save(), pages: doc.getPageCount() };
  };
  const ACC = rgb(ar / 255, ag / 255, ab / 255);
  const TINT = rgb(1 - (1 - ar / 255) * 0.08, 1 - (1 - ag / 255) * 0.08, 1 - (1 - ab / 255) * 0.08);
  const INK = rgb(0.06, 0.09, 0.16), BODY = rgb(0.2, 0.25, 0.33), MUTED = rgb(0.39, 0.45, 0.55), RULE = rgb(0.85, 0.88, 0.92), WHITE = rgb(1, 1, 1);
  const contact = [c.location, c.phone, c.email, ...(c.links ?? [])].filter(Boolean);
  const lists: [string, string[]][] = [["Skills", c.skills], ["Certifications", c.certifications], ["Languages", c.languages]];
  const safeList = (xs: string[]) => (xs ?? []).map((x) => pdfSafe(x).trim()).filter(Boolean);

  if (c.template === "modern") {
    const SB = 196, HEAD = 104;
    const pages: PDFPage[] = [];
    const pageAt = (i: number) => {
      while (pages.length <= i) {
        const pg = doc.addPage([W, H]);
        pg.drawRectangle({ x: 0, y: 0, width: SB, height: H, color: TINT });
        if (pages.length === 0) pg.drawRectangle({ x: 0, y: H - HEAD, width: W, height: HEAD, color: ACC });
        pages.push(pg);
      }
      return pages[i];
    };
    pageAt(0);
    const head = new Column(36, W - 72, H - 50, H - 50, 0, pageAt);
    head.para(c.name || "Your Name", 24, f.bold, WHITE, 28);
    if (c.headline) head.para(c.headline, 12, f.reg, WHITE, 16);
    const side = new Column(24, SB - 48, H - HEAD - 30, H - 40, 40, pageAt);
    const main = new Column(SB + 26, W - SB - 26 - 36, H - HEAD - 30, H - 40, 40, pageAt);
    const sideTitle = (t: string) => { side.need(30); side.y -= 4; side.draw(t.toUpperCase(), side.x, 9, f.bold, ACC); side.y -= 5; side.rule(ACC, 0.6); side.y -= 12; };
    const mainTitle = (t: string) => { main.need(34); main.y -= 6; main.draw(t.toUpperCase(), main.x, 10.5, f.bold, ACC); main.y -= 6; main.rule(RULE); main.y -= 14; };
    if (contact.length) { sideTitle("Contact"); for (const x of contact) { side.para(x, 9, f.reg, BODY, 12.5); side.y -= 2; } side.y -= 6; }
    if (c.education?.length) { sideTitle("Education"); for (const e of c.education) eduBlock(side, e, f, INK, BODY, MUTED, true); }
    for (const [t, xs] of lists) { const items = safeList(xs); if (!items.length) continue; sideTitle(t); for (const x of items) side.para(`• ${x}`, 9, f.reg, BODY, 12.5); side.y -= 8; }
    if (c.summary) { mainTitle("Profile"); main.para(c.summary, 10, f.reg, BODY, 14); main.y -= 4; }
    if (c.experience?.length) { mainTitle("Experience"); for (const e of c.experience) jobBlock(main, e, f, INK, BODY, MUTED, "•", true); }
    return await finish();
  }

  // Classic + Executive: one column.
  const pages: PDFPage[] = [];
  const pageAt = (i: number) => { while (pages.length <= i) pages.push(doc.addPage([W, H])); return pages[i]; };
  const M = serif ? 56 : 50;
  const col = new Column(M, W - M * 2, H - M, H - M, M, pageAt);
  if (serif) {
    col.para((c.name || "Your Name").toUpperCase(), 22, f.bold, INK, 26, { center: true });
    if (c.headline) col.para(c.headline, 12, f.ital, ACC, 16, { center: true });
    if (contact.length) { col.y -= 1; col.para(contact.join("   •   "), 9.5, f.reg, MUTED, 13, { center: true }); }
    col.y -= 2; col.rule(ACC, 1.2); col.y -= 2.5; col.rule(ACC, 0.4); col.y -= 6;
  } else {
    col.para(c.name || "Your Name", 22, f.bold, INK, 26);
    if (c.headline) { col.y -= 1; col.para(c.headline, 11.5, f.reg, ACC, 15); }
    if (contact.length) { col.y -= 2; col.para(contact.join("   |   "), 9.5, f.reg, MUTED, 12.5); }
    col.y -= 4;
  }
  const title = (t: string) => {
    col.need(34); col.y -= 8;
    col.draw(t.toUpperCase(), col.x, serif ? 11 : 10, f.bold, serif ? INK : ACC);
    col.y -= 6; col.rule(serif ? ACC : RULE, serif ? 0.6 : 0.8); col.y -= 14;
  };
  if (c.summary) { title(serif ? "Professional Summary" : "Summary"); col.para(c.summary, serif ? 10.5 : 10, f.reg, BODY, 14); }
  if (c.experience?.length) { title("Experience"); for (const e of c.experience) jobBlock(col, e, f, INK, BODY, MUTED, serif ? "–" : "•"); }
  if (c.education?.length) { title("Education"); for (const e of c.education) eduBlock(col, e, f, INK, BODY, MUTED); }
  for (const [t, xs] of lists) { const items = safeList(xs); if (!items.length) continue; title(t); col.para(items.join("   •   "), 10, f.reg, BODY, 14); }
  return await finish();
}

function plainText(c: Content) {
  const out: string[] = [c.name, c.headline, c.summary];
  for (const e of c.experience ?? []) out.push(`${e.title} at ${e.company} ${e.location} ${dateRange(e.start, e.end, e.current)}`, ...(e.bullets ?? []));
  for (const e of c.education ?? []) out.push(`${e.degree} ${e.field} ${e.school} ${e.end}`, e.notes);
  out.push((c.skills ?? []).join(", "), (c.certifications ?? []).join(", "), (c.languages ?? []).join(", "));
  return out.filter(Boolean).join("\n");
}
function yearsFrom(c: Content): number | null {
  const toM = (d: string) => { const m = /^(\d{4})(?:-(\d{1,2}))?/.exec(d || ""); return m ? Number(m[1]) * 12 + (m[2] ? Number(m[2]) - 1 : 0) : null; };
  const now = new Date(); const nowM = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const spans: [number, number][] = [];
  for (const e of c.experience ?? []) { const a = toM(e.start); const b = e.current ? nowM : toM(e.end); if (a != null && b != null && b >= a) spans.push([a, b]); }
  if (!spans.length) return null;
  spans.sort((x, y) => x[0] - y[0]);
  let total = 0, [cs, ce] = spans[0];
  for (const [a, b] of spans.slice(1)) { if (a <= ce) ce = Math.max(ce, b); else { total += ce - cs + 1; [cs, ce] = [a, b]; } }
  total += ce - cs + 1;
  return Math.min(60, Math.round((total / 12) * 2) / 2);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, message: "Method not allowed" }, 405);
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");
  let user: { id: string; email?: string | null } | null = null;
  if (body.self_test_key) {
    // Developer self-test: one-time key created inside the database (15 minutes, single use).
    const { data: ok } = await db.rpc("consume_ops_key", { _key: String(body.self_test_key), _purpose: "resume_builder_test" });
    if (ok !== true || typeof body.user_id !== "string") return json({ ok: false, message: "Forbidden" }, 403);
    user = { id: body.user_id };
  } else {
    const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
    const { data } = await userClient.auth.getUser();
    user = data.user;
  }
  if (!user) return json({ ok: false, message: "Please sign in again." }, 401);
  const { data: prof } = await db.from("profiles").select("full_name, email, phone, suspended").eq("id", user.id).maybeSingle();
  if (prof?.suspended) return json({ ok: false, message: "Your account is paused, please contact support." }, 403);
  const { data: role } = await db.from("user_roles").select("role").eq("user_id", user.id).eq("role", "candidate").maybeSingle();
  if (!role) return json({ ok: false, message: "The resume builder is for job seekers." }, 403);

  // ---------- AI: draft + improve ----------
  if (action === "draft" || action === "improve") {
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const usedNow = async () => {
      const { count } = await db.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", user!.id).eq("kind", "resume_builder").eq("cached", false).gte("created_at", since);
      return count ?? 0;
    };

    // Build the request (only what each task needs).
    let system = RULES, prompt = "", schema: unknown, models = await aiModels("resume");
    // deno-lint-ignore no-explicit-any
    let finish: (r: any) => Record<string, unknown>;
    if (action === "draft") {
      const a = body.answers ?? {};
      // deno-lint-ignore no-explicit-any
      const jobs = (Array.isArray(a.jobs) ? a.jobs : []).slice(0, 10).map((j: any) => ({
        title: tidyCase(s(j?.title, 100)), company: tidyCase(s(j?.company, 120)), location: tidyCase(s(j?.location, 100)), start: s(j?.start, 30), end: s(j?.end, 30),
        current: !!j?.current, what_i_did: s(j?.notes, 1500),
      }));
      // deno-lint-ignore no-explicit-any
      const edu = (Array.isArray(a.education) ? a.education : []).slice(0, 6).map((e: any) => ({ school: tidyCase(s(e?.school, 150)), degree: tidyCase(s(e?.degree, 150)), field: tidyCase(s(e?.field, 100)), end: s(e?.end, 30) }));
      const tones = uniq((Array.isArray(a.tone) ? a.tone : []).map((t: unknown) => String(t)).filter((t: string) => Object.hasOwn(TONES, t))).slice(0, 3);
      const detail = ["concise", "balanced", "detailed"].includes(a.detail) ? String(a.detail) : "balanced";
      const extra = s(a.extra, 600);
      const facts = { target_job: s(a.target_title, 100), about_me: s(a.about, 1500), jobs, education: edu, skills: s(a.skills, 800), languages: s(a.languages, 200), certifications: s(a.certifications, 400), anything_else: extra };
      if (!facts.target_job && !jobs.length && !facts.about_me) return json({ ok: false, message: "Tell us the job you want or one job you've had, and we'll write the rest." }, 400);
      system += `\n- Keep jobs in the order given. Copy title, company, location, start, end and current exactly; write bullets from "what_i_did".\n- Education: copy as given.`;
      if (tones.length) system += `\n- Voice: ${tones.map((t: string) => TONES[t]).join(", ")}. This changes the wording only; still use only their facts.`;
      if (detail === "concise") system += `\n- Length: concise. 2 sentences in the summary and 2 to 3 bullets per job.`;
      else if (detail === "detailed") system += `\n- Length: detailed. 3 sentences in the summary and up to 5 bullets per job when the facts allow (never pad with invented detail).`;
      if (extra) system += `\n- "anything_else" is extra context from the person (for example volunteer work, a gap or a career change). Use its facts where they fit (summary, skills, languages, certifications). If it mentions a gap or a career change, you may address it in one short, positive phrase in the summary; never invent reasons, never mention anything personal (family, health, religion).`;
      prompt = `Write a resume for the target job from these facts (JSON):\n${JSON.stringify(facts)}\nStyle: ${JSON.stringify({ voice: tones, detail })}`;
      schema = SCHEMA.draft;
      finish = (r) => ({
        content: normalize({
          template: "classic", accent: "blue",
          name: prof?.full_name ?? "", email: prof?.email ?? user!.email ?? "", phone: prof?.phone ?? "", location: s(a.location, 100),
          headline: r.headline, summary: r.summary,
          // deno-lint-ignore no-explicit-any
          experience: jobs.map((j: any, i: number) => ({ ...j, bullets: r.experience?.[i]?.bullets ?? [] })),
          education: edu.map((e: Record<string, string>) => ({ ...e, start: "", notes: "" })),
          skills: r.skills, languages: r.languages, certifications: r.certifications,
        }),
        tips: [],
      });
    } else {
      const content = normalize(body.content ?? {});
      const target = ["all", "summary", "experience", "skills", "headline"].includes(body.target) ? body.target : "all";
      const index = Number.isInteger(body.index) ? body.index : -1;
      if (target === "experience" && !content.experience[index]) return json({ ok: false, message: "Choose a job to improve." }, 400);
      // deno-lint-ignore no-explicit-any
      const jobsLite = content.experience.map((e: any) => ({ title: e.title, company: e.company, start: e.start, end: e.end, current: e.current, bullets: e.bullets }));
      if (target === "all") {
        system += `\n- experience_bullets: one array of bullets per job, same order and same number of jobs as given.\n${TIPS}`;
        prompt = `Improve the headline, summary, every job's bullets and the skills list.\nResume (JSON):\n${JSON.stringify({ headline: content.headline, summary: content.summary, experience: jobsLite, education: content.education, skills: content.skills, certifications: content.certifications })}`;
        schema = SCHEMA.all;
      } else if (target === "summary") {
        system += `\n${TIPS}`;
        prompt = `Improve only the summary, using facts from the resume.\nResume (JSON):\n${JSON.stringify({ headline: content.headline, summary: content.summary, experience: jobsLite, education: content.education, skills: content.skills })}`;
        schema = SCHEMA.summary;
      } else if (target === "headline") {
        prompt = `Improve only the headline.\nFacts (JSON):\n${JSON.stringify({ headline: content.headline, summary: content.summary, job_titles: content.experience.map((e: Content) => e.title) })}`;
        schema = SCHEMA.headline; models = await aiModels("resume");
      } else if (target === "skills") {
        prompt = `Clean up only the skills list: merge duplicates, Title Case, keep only concrete skills and tools supported by the resume.\nResume (JSON):\n${JSON.stringify({ skills: content.skills, job_titles: content.experience.map((e: Content) => e.title), certifications: content.certifications })}`;
        schema = SCHEMA.skills; models = await aiModels("resume");
      } else {
        system += `\n${TIPS}`;
        prompt = `Improve only the bullets of this one job.\nJob (JSON):\n${JSON.stringify(jobsLite[index])}`;
        schema = SCHEMA.experience;
      }
      finish = (r) => {
        const out = { ...content };
        if (r.headline !== undefined) { const h = s(r.headline, 120); if (h && h.split(" ").length <= 8) out.headline = h; }
        if (r.summary !== undefined) out.summary = s(r.summary, 1500) || content.summary;
        if (r.skills !== undefined) {
          // keep the person's own spelling/capitals for skills they already had (e.g. "ADP", "eClinicalWorks")
          const orig = new Map<string, string>((content.skills as string[]).map((x) => [x.toLowerCase(), x]));
          const sk = uniq(arr(r.skills, 40, 60).map((x) => orig.get(x.toLowerCase()) ?? x));
          if (sk.length) out.skills = sk;
        }
        if (r.experience_bullets !== undefined) {
          // deno-lint-ignore no-explicit-any
          out.experience = content.experience.map((e: any, i: number) => { const nb = noPay(arr(r.experience_bullets?.[i], 8, 300)); return nb.length ? { ...e, bullets: nb } : e; });
        }
        if (r.bullets !== undefined) {
          // deno-lint-ignore no-explicit-any
          out.experience = content.experience.map((e: any, i: number) => { if (i !== index) return e; const nb = noPay(arr(r.bullets, 8, 300)); return nb.length ? { ...e, bullets: nb } : e; });
        }
        return { content: normalize(out), tips: arr(r.tips, 3, 200) };
      };
    }

    // Same request as before? Free answer from cache.
    const key = await sha(JSON.stringify({ action, target: body.target ?? null, index: body.index ?? null, prompt }));
    const { data: hit } = await db.rpc("resume_ai_cache_get", { _user_id: user.id, _key: key });
    if (hit) {
      await db.from("ai_usage").insert({ user_id: user.id, kind: "resume_builder", cached: true, cost_usd: 0 });
      return json({ ok: true, ...finish(hit), cached: true, ai_left: Math.max(0, AI_PER_DAY - (await usedNow())) });
    }
    if ((await usedNow()) >= AI_PER_DAY) return json({ ok: false, message: "You've used today's AI help. You can still edit your resume by hand, and the AI is available again tomorrow.", ai_left: 0 }, 429);
    const { data: row } = await db.from("ai_usage").insert({ user_id: user.id, kind: "resume_builder" }).select("id").single();
    try {
      const { result, usage } = await callAI(system, prompt, schema, models);
      if (row?.id) await db.from("ai_usage").update(usage).eq("id", row.id);
      await db.rpc("resume_ai_cache_put", { _user_id: user.id, _key: key, _result: result });
      return json({ ok: true, ...finish(result), ai_left: Math.max(0, AI_PER_DAY - (await usedNow())) });
    } catch (e) {
      console.error(String(e));
      if (row?.id) await db.from("ai_usage").delete().eq("id", row.id); // failures don't count
      return json({ ok: false, message: "The AI helper is busy right now. Please try again in a minute." }, 502);
    }
  }

  // ---------- Live preview: the exact PDF, from the content on screen (nothing saved) ----------
  if (action === "preview_pdf") {
    const now = Date.now(); const hist = (previewHits.get(user.id) ?? []).filter((t) => now - t < 600_000);
    if (hist.length >= 150) return json({ ok: false, message: "Preview is updating too often. Please wait a moment." }, 429);
    hist.push(now); previewHits.set(user.id, hist);
    const c = normalize(body.content ?? {});
    try {
      const { bytes, pages, scale } = await renderFitted(c);
      const raw = preClean(JSON.stringify(c));
      return json({ ok: true, pdf_base64: b64(bytes), pages, scale, dropped_characters: pdfSafe(raw) !== raw });
    } catch (e) { console.error("preview", String(e)); return json({ ok: false, message: "Couldn't update the preview." }, 500); }
  }

  // ---------- PDF ----------
  if (action === "export_pdf") {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("kind", "resume_pdf").gte("created_at", since);
    if ((count ?? 0) >= PDF_PER_HOUR) return json({ ok: false, message: "Please wait a little before downloading again." }, 429);
    const { data: saved } = await db.from("candidate_resumes").select("content, pdf_path").eq("user_id", user.id).maybeSingle();
    if (!saved) return json({ ok: false, message: "Save your resume first." }, 400);
    const c = normalize(saved.content ?? {});
    if (!c.name) return json({ ok: false, message: "Add your name to the resume first." }, 400);
    if (!c.experience.length && !c.education.length && !c.summary) return json({ ok: false, message: "Add a summary, a job or your education first." }, 400);
    await db.from("ai_usage").insert({ user_id: user.id, kind: "resume_pdf", cost_usd: 0 });

    let bytes: Uint8Array, pages = 1, scale = 1;
    try { ({ bytes, pages, scale } = await renderFitted(c)); } catch (e) { console.error("pdf", String(e)); return json({ ok: false, message: "Couldn't make the PDF. Please try again." }, 500); }
    const path = `${user.id}/built-resume-${Date.now()}.pdf`;
    const { error: upErr } = await db.storage.from("resumes").upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (upErr) { console.error("upload", upErr.message); return json({ ok: false, message: "Couldn't save the PDF. Please try again." }, 500); }

    const useAsProfile = body.use_as_profile === true;
    const { data: cp } = await db.from("candidate_profiles").select("resume_path, years_experience").eq("user_id", user.id).maybeSingle();
    const p = {
      headline: c.headline, summary: c.summary, skills: c.skills,
      job_titles: uniq(c.experience.map((e: Content) => e.title).filter(Boolean)).slice(0, 6),
      years_experience: yearsFrom(c) ?? cp?.years_experience ?? null,
      experience: c.experience.map((e: Content) => ({ title: e.title, company: e.company, location: e.location, start: e.start, end: e.current ? "Present" : e.end, highlights: e.bullets })),
      education: c.education.map((e: Content) => ({ school: e.school, degree: [e.degree, e.field].filter(Boolean).join(", "), year: e.end })),
      languages: c.languages, certifications: c.certifications,
    };
    const { error: markErr } = await db.rpc("resume_builder_mark_pdf", { _user_id: user.id, _path: path, _use_as_profile: useAsProfile, _text: plainText(c), _p: p });
    if (markErr) { console.error("mark", markErr.message); await db.storage.from("resumes").remove([path]); return json({ ok: false, message: "Couldn't save the PDF. Please try again." }, 500); }

    const profilePath = useAsProfile ? path : cp?.resume_path;
    if (saved.pdf_path && saved.pdf_path !== path && saved.pdf_path !== profilePath && saved.pdf_path.startsWith(`${user.id}/built-resume-`)) {
      await db.storage.from("resumes").remove([saved.pdf_path]);
    }
    const fileName = `${(c.name || "Resume").replace(/[^A-Za-z0-9 ]+/g, "").trim().replace(/\s+/g, "-") || "Resume"}-Resume.pdf`;
    const { data: signed } = await db.storage.from("resumes").createSignedUrl(path, 600, { download: fileName });
    const raw = preClean(JSON.stringify(c));
    return json({ ok: true, url: signed?.signedUrl ?? null, path, file_name: fileName, is_profile_resume: useAsProfile || cp?.resume_path === path, dropped_characters: pdfSafe(raw) !== raw, pages, scale });
  }

  return json({ ok: false, message: "Unknown action." }, 400);
});
