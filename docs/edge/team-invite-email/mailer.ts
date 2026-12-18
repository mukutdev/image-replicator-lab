// Shared email sender (copied as mailer.ts into each function that sends mail; keep the copies identical).
// Dec 18, 2026: Zoho CPaaS (ZeptoMail engine) is the main provider once the secret ZEPTO_API_KEY exists;
// Brevo (BREVO_API_KEY) stays as the automatic backup. Without ZEPTO_API_KEY nothing changes: Brevo only.
// Secrets: ZEPTO_API_KEY = the agent's "Send Mail token" (with or without the "Zoho-enczapikey " prefix),
//          ZEPTO_API_HOST (optional, default cpaas.zoho.com).

export type MailAddress = { email: string; name?: string };
export type MailAttachment = { content: string; name: string }; // content = base64
export type MailIn = {
  from: MailAddress;
  to: MailAddress[];
  subject: string;
  html: string;
  headers?: Record<string, string>;
  attachments?: MailAttachment[];
  tag?: string;
  replyTo?: MailAddress;
};

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", txt: "text/plain", csv: "text/csv",
};
const mimeOf = (name: string) => MIME[(name.split(".").pop() ?? "").toLowerCase()] ?? "application/octet-stream";

async function viaZoho(key: string, m: MailIn): Promise<void> {
  const host = (Deno.env.get("ZEPTO_API_HOST") || "cpaas.zoho.com").replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const auth = /^zoho-enczapikey /i.test(key.trim()) ? key.trim() : `Zoho-enczapikey ${key.trim()}`;
  const body: Record<string, unknown> = {
    from: { address: m.from.email, ...(m.from.name ? { name: m.from.name } : {}) },
    to: m.to.map((t) => ({ email_address: { address: t.email, ...(t.name ? { name: t.name } : {}) } })),
    subject: m.subject,
    htmlbody: m.html,
  };
  if (m.replyTo) body.reply_to = [{ address: m.replyTo.email, ...(m.replyTo.name ? { name: m.replyTo.name } : {}) }];
  if (m.attachments?.length) body.attachments = m.attachments.map((a) => ({ content: a.content, mime_type: mimeOf(a.name), name: a.name }));
  if (m.headers && Object.keys(m.headers).length) body.mime_headers = m.headers;
  if (m.tag) body.client_reference = m.tag.slice(0, 40);
  const res = await fetch(`https://${host}/v1.1/email`, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Zoho ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

async function viaBrevo(key: string, m: MailIn): Promise<void> {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: m.from.name ?? "JobsAnytime", email: m.from.email },
      to: m.to,
      subject: m.subject,
      htmlContent: m.html,
      ...(m.tag ? { tags: [m.tag] } : {}),
      ...(m.replyTo ? { replyTo: m.replyTo } : {}),
      ...(m.headers ? { headers: m.headers } : {}),
      ...(m.attachments?.length ? { attachment: m.attachments } : {}),
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

/** True when at least one provider is configured. */
export const mailConfigured = () => !!(Deno.env.get("ZEPTO_API_KEY") || Deno.env.get("BREVO_API_KEY"));

/** Sends one email; returns the provider that accepted it. Throws when every provider failed. */
export async function sendMail(m: MailIn): Promise<"zoho" | "brevo"> {
  if (!m.to.length) throw new Error("no recipients");
  const zoho = Deno.env.get("ZEPTO_API_KEY");
  const brevo = Deno.env.get("BREVO_API_KEY");
  const errors: string[] = [];
  if (zoho) {
    try { await viaZoho(zoho, m); return "zoho"; } catch (e) { errors.push(String((e as Error).message ?? e)); console.error("zoho send failed", errors[0]); }
  }
  if (brevo) {
    try { await viaBrevo(brevo, m); return "brevo"; } catch (e) { errors.push(String((e as Error).message ?? e)); }
  }
  throw new Error(errors.length ? errors.join(" | ") : "No email provider configured (ZEPTO_API_KEY / BREVO_API_KEY)");
}
