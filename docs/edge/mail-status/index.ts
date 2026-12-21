// Diagnostics (admin use only; verify_jwt on): Brevo plan credits + recent transactional event counts.
// Results go to private.brevo_check only. Dec 21, 2026.
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const h = { accept: "application/json", "api-key": Deno.env.get("BREVO_API_KEY") ?? "" };
  const acc = await fetch("https://api.brevo.com/v3/account", { headers: h }).then((r) => r.json()).catch((e) => ({ error: String(e) }));
  const start = new Date(Date.now() - 2 * 86400e3).toISOString().slice(0, 10);
  const end = new Date().toISOString().slice(0, 10);
  const counts: Record<string, number> = {};
  const hourly: Record<string, Record<string, number>> = {};
  let total = 0;
  for (let off = 0; off < 7500; off += 2500) {
    const ev = await fetch(`https://api.brevo.com/v3/smtp/statistics/events?limit=2500&offset=${off}&startDate=${start}&endDate=${end}&sort=desc`, { headers: h }).then((r) => r.json()).catch(() => ({}));
    // deno-lint-ignore no-explicit-any
    const list: any[] = ev?.events ?? [];
    total += list.length;
    for (const e of list) {
      counts[e.event] = (counts[e.event] ?? 0) + 1;
      const k = String(e.date).slice(0, 13);
      hourly[k] ??= {};
      hourly[k][e.event] = (hourly[k][e.event] ?? 0) + 1;
    }
    if (list.length < 2500) break;
  }
  // deno-lint-ignore no-explicit-any
  const plan = (acc?.plan ?? []).map((p: any) => ({ type: p.type, credits: p.credits, creditsType: p.creditsType }));
  await db.rpc("brevo_check_save", { _data: { mail_status: true, plan, counts, hourly, total, acc_error: acc?.error ?? acc?.message ?? null } });
  return Response.json({ ok: true, plan, counts, total });
});
