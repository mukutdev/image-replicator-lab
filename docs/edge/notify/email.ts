// JobsAnytime notification email design (same look as the sign-in emails).
// v24 (Dec 3, Aron C9): every email footer carries the platform disclaimer (DISCLAIMER below). v25 (Dec 7): index.ts adds the job seeker "Application received" email; this file unchanged.
const BLUE = "#2563EB", WORD_BLUE = "#1D8CF8", INK = "#0F172A", BODY = "#475569", MUTED = "#94A3B8";
const FONT = "'Figtree','Segoe UI',Helvetica,Arial,sans-serif";
export const DISCLAIMER = "JobsAnytime is a job platform, not an employment agency or recruiting firm. We provide the tools and the distribution &mdash; employers make their own hiring decisions, and we don&rsquo;t guarantee that a position will be filled or a candidate hired.";

export const esc = (s: unknown) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

export const strong = (s: unknown) => `<strong style="color:${INK};">${esc(s)}</strong>`;

export function button(label: string, url: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px;">
  <tr><td align="center" bgcolor="${BLUE}" style="border-radius:10px;">
    <a href="${esc(url)}" target="_blank" style="display:inline-block;padding:14px 30px;font-family:${FONT};font-size:16px;font-weight:600;line-height:20px;color:#ffffff;text-decoration:none;border-radius:10px;">${esc(label)}</a>
  </td></tr>
</table>`;
}

export function quote(text: unknown) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;">
  <tr><td style="background:#F8FAFC;border-left:3px solid ${BLUE};border-radius:6px;padding:14px 16px;font-family:${FONT};font-size:15px;line-height:23px;color:${BODY};">${esc(text)}</td></tr>
</table>`;
}

// intro/extra are trusted HTML built with esc()/strong(); never pass raw user text.
export function layout(o: { site: string; preheader: string; eyebrow: string; title: string; intro: string; extra?: string; action?: string; note?: string; footer?: string }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${esc(o.title)}</title>
</head>
<body style="margin:0;padding:0;background:#F3F5F9;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F3F5F9;">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3F5F9;">
  <tr><td align="center" style="padding:36px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
      <tr><td style="padding:0 6px 22px;font-family:${FONT};font-size:24px;font-weight:700;letter-spacing:-0.3px;">
        <a href="${esc(o.site)}" target="_blank" style="text-decoration:none;"><span style="color:${INK};">Jobs</span><span style="color:${WORD_BLUE};">Anytime</span></a>
      </td></tr>
      <tr><td style="background:#ffffff;border:1px solid #E5E9F0;border-top:4px solid ${BLUE};border-radius:16px;padding:40px 36px 32px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${BLUE};padding-bottom:10px;">${esc(o.eyebrow)}</td></tr>
          <tr><td style="font-family:${FONT};font-size:26px;line-height:34px;font-weight:700;color:${INK};padding-bottom:14px;">${esc(o.title)}</td></tr>
          <tr><td style="font-family:${FONT};font-size:16px;line-height:26px;color:${BODY};">${o.intro}${o.extra ?? ""}</td></tr>
          ${o.action ? `<tr><td>${o.action}</td></tr>` : ""}
          ${o.note ? `<tr><td style="font-family:${FONT};font-size:14px;line-height:22px;color:${BODY};padding:8px 0 4px;">${o.note}</td></tr>` : ""}
        </table>
      </td></tr>
      <tr><td align="center" style="padding:26px 12px 0;font-family:${FONT};font-size:12px;line-height:19px;color:${MUTED};">
        <strong style="color:#64748B;">JobsAnytime</strong> &middot; Hiring just got easier.<br>
        Serving Jewish communities across America.<br><br>
        ${o.footer ?? "You&rsquo;re receiving this because you have a JobsAnytime account."}<br><br>
        ${DISCLAIMER}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
