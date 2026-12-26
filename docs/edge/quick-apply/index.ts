import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Quick Apply: apply without an account first.
//   { action: "start", job_id, full_name, email, phone?, note?, share_contact?, file_name, file_base64 }   (no sign-in)
//       -> saves the application as pending (resume in a private folder) and returns { pending_id, claim }.
//          The browser keeps both, then sends the email code with supabase.auth.signInWithOtp.
//   { action: "complete", items: [{ pending_id, claim }] }   (signed in with the code-verified email)
//       -> sends each pending application whose email matches the signed-in account. Safe to repeat.
// Only the browser holding the claim key can complete a pending application, so nobody can apply in someone else's name.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const MAX_BYTES = 5 * 1024 * 1024;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc = new TextEncoder();
const sha256 = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

function decodeBase64(b64: string): Uint8Array | null {
  try {
    const clean = b64.replace(/^data:[^,]*,/, "").replace(/\s/g, "");
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch { return null; }
}
// Real file type from the first bytes (not the name): PDF or Word (.docx is a zip).
function kind(bytes: Uint8Array): { ext: "pdf" | "docx"; type: string } | null {
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return { ext: "pdf", type: "application/pdf" };
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return { ext: "docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // Dec 26 (audit #7): a body that can't be read (too large / cut off) used to fall through to "Please enter your full name."
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "We couldn't read your application (the file may be too large). Please use a PDF or Word file under 5 MB and try again." }, 400);

  // ---------- Save the application before there is an account ----------
  if (body.action === "start") {
    const jobId = String(body.job_id ?? "");
    const name = clip(body.full_name, 120);
    const email = clip(body.email, 254).toLowerCase();
    const phone = clip(body.phone, 30);
    const note = clip(body.note, 2000);
    const fileName = clip(body.file_name, 160).replace(/[<>/\\]/g, "") || null;
    if (!UUID.test(jobId)) return json({ error: "Job not found." }, 404);
    if (name.length < 2) {
      console.warn("quick-apply start without name", JSON.stringify({ keys: Object.keys(body), file: typeof body.file_base64 === "string" ? body.file_base64.length : null }));
      return json({ error: "Please enter your full name." }, 400);
    }
    if (!EMAIL.test(email)) return json({ error: "Please enter a valid email address." }, 400);
    if (typeof body.file_base64 !== "string" || !body.file_base64) return json({ error: "Please add your resume (PDF or Word)." }, 400);
    const bytes = decodeBase64(body.file_base64);
    if (!bytes || bytes.length < 100) return json({ error: "We couldn't read that file. Please try again." }, 400);
    if (bytes.length > MAX_BYTES) return json({ error: "Your resume is over 5 MB. Please upload a smaller file." }, 400);
    const k = kind(bytes);
    if (!k) return json({ error: "Please upload a PDF or Word (.docx) file." }, 400);

    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
    const ipHash = ip ? await sha256(`ja-quick-apply:${ip}`) : null;
    const { data: can, error: canErr } = await admin.rpc("qa_can_start", { _job: jobId, _email: email, _ip_hash: ipHash });
    if (canErr) { console.error(canErr); return json({ error: "Something went wrong. Please try again." }, 500); }
    if (can !== "ok") return json({ error: String(can) }, 409);

    // tidy up old finished / expired ones (best effort)
    const { data: old } = await admin.rpc("qa_cleanup", { _limit: 20 });
    if (Array.isArray(old) && old.length) await admin.storage.from("resumes").remove(old as string[]);

    const id = crypto.randomUUID();
    const path = `pending/${id}.${k.ext}`;
    const up = await admin.storage.from("resumes").upload(path, bytes, { contentType: k.type, upsert: false });
    if (up.error) { console.error(up.error); return json({ error: "We couldn't save your resume. Please try again." }, 500); }
    const claim = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { error: insErr } = await admin.rpc("qa_insert_pending", {
      _id: id, _job: jobId, _email: email, _name: name, _phone: phone || null, _note: note || null, _share: body.share_contact === true,
      _resume_path: path, _file_name: fileName, _claim_hash: await sha256(claim), _ip_hash: ipHash,
    });
    if (insErr) { console.error(insErr); await admin.storage.from("resumes").remove([path]); return json({ error: "Something went wrong. Please try again." }, 500); }
    return json({ pending_id: id, claim, expires_in_days: 30 });
  }

  // ---------- After the email code: send the saved application(s) ----------
  if (body.action === "complete") {
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user?.email) return json({ error: "Please enter the code from your email first." }, 401);
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 10);
    if (!items.length) return json({ results: [] });
    const results: { pending_id: string; status: string; job_id?: string; application_id?: string }[] = [];
    for (const it of items) {
      const pid = String(it?.pending_id ?? "");
      const claim = String(it?.claim ?? "");
      if (!UUID.test(pid) || !/^[0-9a-f]{48}$/.test(claim)) { results.push({ pending_id: pid, status: "not_found" }); continue; }
      const { data: p } = await admin.rpc("qa_pending_for_claim", { _id: pid, _claim_hash: await sha256(claim) });
      if (!p) { results.push({ pending_id: pid, status: "not_found" }); continue; }
      if (String(p.email) !== user.email.toLowerCase()) { results.push({ pending_id: pid, status: "email_mismatch" }); continue; }
      if (p.completed || p.expired) {
        const { data: r } = await admin.rpc("qa_complete", { _user: user.id, _pending: pid, _resume_path: null });
        results.push({ pending_id: pid, ...(r as Record<string, string>) } as never);
        continue;
      }
      const ext = String(p.resume_path).endsWith(".docx") ? "docx" : "pdf";
      const dest = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const cp = await admin.storage.from("resumes").copy(String(p.resume_path), dest);
      if (cp.error) { console.error(cp.error); results.push({ pending_id: pid, status: "error" }); continue; }
      const { data: r, error } = await admin.rpc("qa_complete", { _user: user.id, _pending: pid, _resume_path: dest });
      const status = (r as { status?: string } | null)?.status ?? "error";
      if (error) console.error(error);
      if (error || status !== "applied") await admin.storage.from("resumes").remove([dest]);
      results.push({ pending_id: pid, ...(error ? { status: "error" } : (r as Record<string, string>)) } as never);
    }
    return json({ results });
  }

  return json({ error: "Unknown action." }, 400);
});

