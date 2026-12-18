// Diagnostics (admin use only; verify_jwt on). Results go to private.brevo_check only.
// Dec 18 v8: {"waha_groups": true} lists the WAHA session's WhatsApp groups with "only admins can send" and
// whether our number is an admin, to find which group refuses our posts (403 forbidden).
// (Earlier versions: Brevo account/delivery stats, applicant export, Zoho test — see client-requests-2026-12-17.md.)
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let body: { waha_groups?: boolean } = {};
  try { body = await req.json(); } catch { /* empty */ }
  if (body.waha_groups) {
    const { data: cfg } = await db.rpc("whatsapp_alerts_config");
    const c = (cfg ?? {}) as { waha_url?: string; session?: string };
    const key = Deno.env.get("WAHA_API_KEY") ?? "";
    if (!c.waha_url || !c.session) return Response.json({ ok: false, error: "not configured" }, { status: 500 });
    const get = async (path: string) => {
      const r = await fetch(`${c.waha_url}${path}`, { headers: { accept: "application/json", "X-Api-Key": key }, signal: AbortSignal.timeout(30000) });
      return { status: r.status, body: await r.json().catch(() => null) };
    };
    const me = await get(`/api/sessions/${c.session}/me`);
    // our ids: phone JID and (newer WhatsApp) LID
    const mine_ids = [me.body?.id, me.body?.lid, me.body?.jid].filter(Boolean).map((v) => String(v).split("@")[0].split(":")[0]);
    const myNum = mine_ids[0] ?? "";
    const g = await get(`/api/${c.session}/groups`);
    // deno-lint-ignore no-explicit-any
    const list: any[] = Array.isArray(g.body) ? g.body : Object.values(g.body ?? {});
    const groups = list.map((x) => {
      // deno-lint-ignore no-explicit-any
      const parts: any[] = x.participants ?? x.groupMetadata?.participants ?? [];
      // deno-lint-ignore no-explicit-any
      const mine = parts.find((p: any) => [p.id?._serialized ?? p.id, p.jid, p.lid, p.phoneNumber, p.JID, p.LID].filter(Boolean)
        .some((v) => mine_ids.includes(String(v).split("@")[0].split(":")[0])));
      return {
        id: x.id?._serialized ?? x.id ?? x.JID ?? null,
        name: x.subject ?? x.name ?? x.Name ?? null,
        announce: x.announce ?? x.groupMetadata?.announce ?? x.IsAnnounce ?? null,
        restrict: x.restrict ?? x.groupMetadata?.restrict ?? null,
        size: parts.length,
        member: !!mine,
        admin: mine ? (mine.admin ?? (mine.isAdmin || mine.isSuperAdmin ? "admin" : null)) : null,
      };
    });
    // deno-lint-ignore no-explicit-any
    const sample = (list[0]?.participants ?? []).slice(0, 2).map((p: any) => Object.keys(p));
    await db.rpc("brevo_check_save", { _data: { waha_groups: groups, me_keys: Object.keys(me.body ?? {}), mine_n: mine_ids.length, sample_keys: sample, status: g.status } });
    return Response.json({ ok: true, n: groups.length });
  }
  return Response.json({ ok: false }, { status: 400 });
});
