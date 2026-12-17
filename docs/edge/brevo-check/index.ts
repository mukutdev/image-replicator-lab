// Dec 17 one-off export of a job's applicants (signed resume links, 14 days). Results go to private.brevo_check only.
// (v1/v2 of this function read Brevo account + delivery stats the same way; see client-requests-2026-12-17.md.)
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let body: { export_job?: string } = {};
  try { body = await req.json(); } catch { /* empty */ }
  if (body.export_job && /^[0-9a-f-]{36}$/i.test(body.export_job)) {
    const { data: apps } = await db.from("applications").select("id, candidate_id, note, created_at, status").eq("job_id", body.export_job).order("created_at");
    const rows = [];
    for (const a of apps ?? []) {
      const { data: p } = await db.from("profiles").select("full_name, email, phone").eq("id", a.candidate_id).maybeSingle();
      const { data: cp } = await db.from("candidate_profiles").select("resume_path, headline, city, state").eq("user_id", a.candidate_id).maybeSingle();
      let resume: string | null = null;
      if (cp?.resume_path) {
        const { data: s } = await db.storage.from("resumes").createSignedUrl(cp.resume_path, 60 * 60 * 24 * 14);
        resume = s?.signedUrl ?? null;
      }
      rows.push({ applied: a.created_at, name: p?.full_name ?? "", email: p?.email ?? "", phone: p?.phone ?? "", headline: cp?.headline ?? "", city: [cp?.city, cp?.state].filter(Boolean).join(", "), note: a.note ?? "", resume });
    }
    await db.rpc("brevo_check_save", { _data: { export_job: body.export_job, rows } });
    return Response.json({ ok: true, n: rows.length });
  }
  return Response.json({ ok: false }, { status: 400 });
});
