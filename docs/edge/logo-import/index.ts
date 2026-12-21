// Admin tool (verify_jwt on; called from the database with the service setup only): copy a company's logo from its own
// website into the public "logos" bucket and set companies.logo_url. Dec 21, 2026 (Aron: Mai Placement logo).
// Body: {"company_id": uuid, "url": "https://...png|jpg|webp|svg"}. Max 2 MB, images only. Result in private.brevo_check.
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const body = await req.json().catch(() => ({})) as { company_id?: string; url?: string };
  const save = (d: unknown) => db.rpc("brevo_check_save", { _data: { logo_import: d } });
  if (!body.company_id || !/^[0-9a-f-]{36}$/i.test(body.company_id) || !body.url || !/^https:\/\//.test(body.url)) {
    await save({ error: "bad input" });
    return Response.json({ ok: false }, { status: 400 });
  }
  const { data: co } = await db.from("companies").select("id, name").eq("id", body.company_id).maybeSingle();
  if (!co) { await save({ error: "no company" }); return Response.json({ ok: false }, { status: 404 }); }
  const r = await fetch(body.url, { signal: AbortSignal.timeout(20000) });
  const type = (r.headers.get("content-type") ?? "").split(";")[0].trim();
  const ext = ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" } as Record<string, string>)[type];
  const buf = new Uint8Array(await r.arrayBuffer());
  if (!r.ok || !ext || buf.length === 0 || buf.length > 2 * 1024 * 1024) {
    await save({ error: "bad image", status: r.status, type, size: buf.length });
    return Response.json({ ok: false }, { status: 422 });
  }
  const path = `${co.id}/${Date.now()}.${ext}`;
  const up = await db.storage.from("logos").upload(path, buf, { contentType: type, upsert: false });
  if (up.error) { await save({ error: up.error.message }); return Response.json({ ok: false }, { status: 500 }); }
  const url = db.storage.from("logos").getPublicUrl(path).data.publicUrl;
  const { error } = await db.from("companies").update({ logo_url: url }).eq("id", co.id);
  await save({ company: co.name, url, size: buf.length, type, error: error?.message ?? null });
  return Response.json({ ok: !error, url });
});
