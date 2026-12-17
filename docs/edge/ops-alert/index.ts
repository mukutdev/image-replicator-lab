import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Receives health reports from the n8n watchdog workflow "JobsAnytime watchdog" (every 10 minutes): { source: "waha", ok: boolean, detail: string }.
// Emails the admins when a source reports a problem (at most once every 3 hours per source) and again when it is fixed.
const ADMINS = ["mukutckb1@gmail.com", "net.anytime@gmail.com"];
const SENDER_EMAIL = Deno.env.get("BREVO_SENDER_EMAIL") ?? "noreply@jobsanytime.net";
const SOURCES: Record<string, { name: string; fix: string }> = {
  waha: {
    name: "WhatsApp connection (WAHA)",
    fix: `<ol><li>Open the WAHA dashboard (waha-wrtm.srv1765080.hstgr.cloud/dashboard) and look at the jobsAnytime session.</li>
<li>If it shows SCAN_QR_CODE: click the camera icon and scan the QR code from the JobsAnytime phone (WhatsApp → Settings → Linked devices → Link a device).</li>
<li>If it stays STARTING or FAILED: in Hostinger → VPS → Docker Manager, open the menu of <b>waha-wrtm</b> and click <b>Update</b> (WhatsApp often stops accepting old versions), then check the dashboard again.</li></ol>
<p>Until this is fixed, jobs posted in the WhatsApp groups do not reach jobsanytime.net and are not broadcast.</p>`,
  },
  // Dec 17: the group posts (n8n "Auto Post to multiple groups") failed silently for 2 days (wrong WAHA session name).
  // Auto Post now reports after every run: ok when all groups got the post, a problem when any send failed.
  broadcast: {
    name: "WhatsApp group posts (n8n workflow \"Auto Post to multiple groups\")",
    fix: `<ol><li>Open n8n (n8n-sbdn.srv1765080.hstgr.cloud) \u2192 workflow <b>Auto Post to multiple groups</b> \u2192 Executions, open the last run and look at the <b>WAHA sendText</b> step for the error.</li>
<li>"Session ... does not exist": the session name in that step must be exactly <b>jobsAnytime</b>. "401": the WAHA API key changed \u2014 update the X-Api-Key in that step. "Not in WORKING status": see the WhatsApp connection email / WAHA dashboard.</li></ol>
<p>Until this is fixed, jobs are saved on the website but are not posted to the WhatsApp groups.</p>`,
  },
  jobflow: {
    name: "WhatsApp \u2192 website job automation (n8n workflow \"Jobsanytime\")",
    fix: `<ol><li>Open n8n (n8n-sbdn.srv1765080.hstgr.cloud) \u2192 workflow <b>Jobsanytime</b> \u2192 Executions, and open the failed run to see which step failed.</li>
<li>If the AI step failed with a "deprecated" or "not found" model error: open the <b>OpenAI Chat Model</b> step, pick a current model from the list, save and publish. Then use "Retry" on the failed run.</li></ol>
<p>Until this is fixed, jobs posted in the WhatsApp groups do not reach jobsanytime.net.</p>`,
  },
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
function sameKey(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function email(subject: string, html: string) {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) throw new Error("BREVO_API_KEY missing");
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "JobsAnytime", email: SENDER_EMAIL }, to: ADMINS.map((email) => ({ email })), subject, htmlContent: html, tags: ["ops_alert"] }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}`);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  // Same shared key n8n already uses for job-ingest (x-ingest-key).
  const expected = Deno.env.get("JOB_INGEST_KEY") ?? "";
  if (expected.length < 16 || !sameKey(req.headers.get("x-ingest-key") ?? "", expected)) return json({ ok: false, error: "not allowed" }, 403);
  const b = await req.json().catch(() => null);
  const source = typeof b?.source === "string" ? b.source : "";
  const info = SOURCES[source];
  if (!info) return json({ ok: false, error: "unknown source" }, 400);
  const ok = b?.ok === true;
  const detail = typeof b?.detail === "string" ? b.detail.slice(0, 500) : "";

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: outcome, error } = await db.rpc("ops_watch_record", { _source: source, _ok: ok, _problem: ok ? null : (detail || "problem reported") });
  if (error) return json({ ok: false, error: error.message }, 500);

  if (outcome === "alert") {
    await email(`Action needed: ${info.name} is not working`, `<p>The automatic check found a problem with the ${esc(info.name)}:</p><p><b>${esc(detail || "problem reported")}</b></p>${info.fix}${source === "waha" ? "<p>You will get another email when it works again.</p>" : ""}`)
      .catch((e) => console.error("alert email failed", String(e)));
  } else if (outcome === "recovered") {
    await email(`Resolved: ${info.name} is working again`, `<p>The ${esc(info.name)} is working again.</p>`)
      .catch((e) => console.error("recovered email failed", String(e)));
  }
  return json({ ok: true, outcome });
});
