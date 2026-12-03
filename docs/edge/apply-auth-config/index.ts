import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// v16 (Dec 4, C9): adds the "not an employment agency" line to the sign-in / sign-up email templates.
// One-shot: needs a 15-minute ops key (purpose 'auth_config') and the JA_MGMT_TOKEN secret. Switched back to the disabled stub right after use.
//   { key, action: "preview" } -> which templates exist / already have the line
//   { key, action: "apply" }   -> adds the line to every template that lacks it
const REF = "gipkdgvikgcgrvajruoj";
const LINE = "JobsAnytime is a job platform, not an employment agency or recruiting firm. We provide the tools and the distribution — employers make their own hiring decisions, and we don't guarantee that a position will be filled or a candidate hired.";
const MARK = "not an employment agency";
const FIELDS = ["mailer_templates_magic_link_content", "mailer_templates_confirmation_content", "mailer_templates_invite_content", "mailer_templates_recovery_content", "mailer_templates_email_change_content", "mailer_templates_reauthentication_content"];
const block = `<p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#6b7280">${LINE}</p>`;

function addLine(html: string): string {
  if (!html || html.includes(MARK)) return html;
  const i = html.toLowerCase().lastIndexOf("</body>");
  return i >= 0 ? html.slice(0, i) + block + html.slice(i) : html + block;
}

Deno.serve(async (req) => {
  const body = await req.json().catch(() => ({}));
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: ok } = await admin.rpc("consume_ops_key", { _key: String(body.key ?? ""), _purpose: "auth_config" });
  if (ok !== true) return Response.json({ ok: false, error: "forbidden" }, { status: 403 });
  const token = Deno.env.get("JA_MGMT_TOKEN") ?? "";
  if (!token) return Response.json({ ok: false, error: "JA_MGMT_TOKEN missing" }, { status: 500 });
  const api = `https://api.supabase.com/v1/projects/${REF}/config/auth`;
  const res = await fetch(api, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return Response.json({ ok: false, error: `get ${res.status}` }, { status: 502 });
  const cfg = await res.json();
  const report = FIELDS.map((f) => ({ field: f, has: typeof cfg[f] === "string" && cfg[f].length > 0, done: typeof cfg[f] === "string" && cfg[f].includes(MARK) }));
  if (body.action !== "apply") return Response.json({ ok: true, report });
  const patch: Record<string, string> = {};
  for (const f of FIELDS) if (typeof cfg[f] === "string" && cfg[f] && !cfg[f].includes(MARK)) patch[f] = addLine(cfg[f]);
  if (!Object.keys(patch).length) return Response.json({ ok: true, changed: 0, report });
  const up = await fetch(api, { method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(patch) });
  if (!up.ok) return Response.json({ ok: false, error: `patch ${up.status}`, detail: (await up.text()).slice(0, 300) }, { status: 502 });
  return Response.json({ ok: true, changed: Object.keys(patch).length, fields: Object.keys(patch) });
});
