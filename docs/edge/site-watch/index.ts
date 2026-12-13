import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Watches jobsanytime.net (every 15 minutes from pg_cron).
// Checks: jobsanytime.net and www point only at the site's host IP, and both open over https with a valid certificate,
// and that the n8n WhatsApp watchdog is still reporting (ops_watch).
// On a problem it emails the admins (at most once every 3 hours) with what is wrong and how to fix it; it emails again when fixed.
const HOSTS = ["jobsanytime.net", "www.jobsanytime.net"];
const IPV4 = "185.41.148.220";
const IPV6 = "2a07:8240::220";
const ADMINS = ["mukutckb1@gmail.com", "net.anytime@gmail.com"];
const SENDER_EMAIL = Deno.env.get("BREVO_SENDER_EMAIL") ?? "noreply@jobsanytime.net";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function lookup(name: string, type: "A" | "AAAA"): Promise<string[] | null> {
  const r = await fetch(`https://dns.google/resolve?name=${name}&type=${type}`, { signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!r?.ok) return null;
  const d = await r.json().catch(() => null);
  const want = type === "A" ? 1 : 28;
  return ((d?.Answer ?? []) as { type: number; data: string }[]).filter((a) => a.type === want).map((a) => a.data);
}

async function check(): Promise<string[]> {
  const problems: string[] = [];
  for (const host of HOSTS) {
    const a = await lookup(host, "A");
    if (a === null) problems.push(`${host}: DNS lookup failed`);
    else if (a.length !== 1 || a[0] !== IPV4) problems.push(`${host}: A record is ${a.join(", ") || "missing"} (should be only ${IPV4})`);
    const aaaa = await lookup(host, "AAAA");
    if (aaaa && aaaa.length && !(aaaa.length === 1 && aaaa[0] === IPV6)) problems.push(`${host}: AAAA record is ${aaaa.join(", ")} (should be only ${IPV6})`);
    try {
      const res = await fetch(`https://${host}/`, { redirect: "follow", signal: AbortSignal.timeout(20000) });
      if (!res.ok) problems.push(`https://${host} answered ${res.status}`);
      await res.body?.cancel();
    } catch (e) {
      problems.push(`https://${host} does not open (${String((e as Error)?.message ?? e).slice(0, 160)})`);
    }
  }
  return problems;
}

async function email(subject: string, html: string) {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) throw new Error("BREVO_API_KEY missing");
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "JobsAnytime", email: SENDER_EMAIL }, to: ADMINS.map((email) => ({ email })), subject, htmlContent: html, tags: ["site_watch"] }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}`);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  // One retry 60 s later so a short blip does not send an email.
  let problems = await check();
  if (problems.length) { await new Promise((r) => setTimeout(r, 60000)); problems = await check(); }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // Dead-man check: the n8n WhatsApp watchdog reports every 10 minutes; silence means n8n or the server is down.
  const { data: stale } = await db.rpc("ops_watch_stale", { _minutes: 40 });
  const siteProblems = problems.length;
  for (const s of (stale as string[] | null) ?? []) problems.push(`${s} (n8n or the WhatsApp server may be down: check Hostinger \u2192 VPS \u2192 Docker Manager)`);
  const { data: outcome, error } = await db.rpc("site_watch_record", { _ok: problems.length === 0, _problem: problems.join("\n") || null });
  if (error) return json({ ok: false, error: error.message }, 500);

  if (outcome === "alert") {
    const dnsFix = siteProblems ? `<p><b>How to fix the website address (Namecheap \u2192 Domain List \u2192 jobsanytime.net \u2192 Advanced DNS):</b></p>
<ul><li>A Record, host <b>@</b> \u2192 <b>${IPV4}</b></li><li>A Record, host <b>www</b> \u2192 <b>${IPV4}</b></li>
<li>AAAA Record, host <b>@</b> \u2192 <b>${IPV6}</b></li><li>AAAA Record, host <b>www</b> \u2192 <b>${IPV6}</b></li>
<li>Remove any other A, AAAA, ALIAS or CNAME record for <b>@</b> or <b>www</b> (for example ones pointing to easywp.com).</li></ul>
<p>Do not connect jobsanytime.net to the old WordPress site in EasyWP.</p>` : "";
    await email(siteProblems ? "Action needed: jobsanytime.net is not reachable correctly" : "Action needed: the WhatsApp job automation server is not reporting",
      `<p>The automatic check found a problem:</p><ul>${problems.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>${dnsFix}<p>You will get another email when everything is back to normal.</p>`).catch((e) => console.error("alert email failed", String(e)));
  } else if (outcome === "recovered") {
    await email("Resolved: jobsanytime.net checks are back to normal", `<p>jobsanytime.net opens normally again and the WhatsApp automation server is reporting.</p>`)
      .catch((e) => console.error("recovered email failed", String(e)));
  }
  return json({ ok: true, problems, outcome });
});
