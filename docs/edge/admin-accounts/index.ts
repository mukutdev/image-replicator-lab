import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Admin-only accounts and roles (B8). Separate from "admin-users" (removal), which is unchanged.
//   "find":     { q } (email or name, 2+ chars) -> { users: [{ id, email, full_name, roles, created_at }] }  (max 20)
//   "create":   { email, full_name?, role: "candidate" | "employer" | "admin" } -> { user }
//               Account is created with a confirmed email; the person signs in at /login with an email code as usual.
//   "set_role": { user_id, role, enabled } -> { user }
//               Guards: an admin can't remove their own admin role, and the last admin can't be removed.
// Every change is written to audit_log.

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES = ["candidate", "employer", "admin"] as const;
type Role = typeof ROLES[number];
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const svc = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Please sign in again." }, 401);
  const { data: isAdmin } = await svc.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (!isAdmin) return json({ error: "Admins only." }, 403);

  const body = await req.json().catch(() => ({}));

  async function shape(ids: string[]) {
    if (!ids.length) return [];
    const [{ data: profs }, { data: roles }] = await Promise.all([
      svc.from("profiles").select("id, email, full_name, created_at").in("id", ids),
      svc.from("user_roles").select("user_id, role").in("user_id", ids),
    ]);
    return (profs ?? []).map((p) => ({
      id: p.id, email: p.email, full_name: p.full_name, created_at: p.created_at,
      roles: (roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role as Role).sort(),
    }));
  }

  if (body.action === "find") {
    const q = String(body.q ?? "").trim().replace(/[%_,()]/g, "");
    if (q.length < 2) return json({ users: [] });
    const { data, error } = await svc.from("profiles").select("id").or(`email.ilike.%${q}%,full_name.ilike.%${q}%`).limit(20);
    if (error) { console.error(error); return json({ error: "Search failed." }, 500); }
    return json({ users: await shape((data ?? []).map((d) => d.id)) });
  }

  if (body.action === "create") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const name = String(body.full_name ?? "").trim().slice(0, 100);
    const role = String(body.role ?? "") as Role;
    if (!EMAIL.test(email)) return json({ error: "Enter a valid email." }, 400);
    if (!ROLES.includes(role)) return json({ error: "Choose a role." }, 400);
    const { data: existing } = await svc.from("profiles").select("id").eq("email", email).maybeSingle();
    if (existing) return json({ error: "An account with this email already exists. Search for it to change its roles." }, 409);
    const { data: created, error } = await svc.auth.admin.createUser({ email, email_confirm: true, user_metadata: name ? { full_name: name } : {} });
    if (error || !created?.user) {
      console.error(error);
      return json({ error: /already/i.test(error?.message ?? "") ? "An account with this email already exists." : "Couldn't create the account." }, 400);
    }
    const id = created.user.id;
    const { error: roleErr } = await svc.from("user_roles").insert({ user_id: id, role });
    if (roleErr) console.error("role", roleErr.message);
    await svc.from("audit_log").insert({ actor_id: user.id, action: "user.created_by_admin", target_type: "user", target_id: id, details: { email, role } });
    return json({ user: (await shape([id]))[0] ?? null });
  }

  if (body.action === "set_role") {
    const id = String(body.user_id ?? "");
    const role = String(body.role ?? "") as Role;
    const enabled = body.enabled === true;
    if (!UUID.test(id)) return json({ error: "User not found." }, 404);
    if (!ROLES.includes(role)) return json({ error: "Unknown role." }, 400);
    const { data: prof } = await svc.from("profiles").select("id, removed_at").eq("id", id).maybeSingle();
    if (!prof) return json({ error: "User not found." }, 404);
    if (prof.removed_at) return json({ error: "This account was removed." }, 409);
    if (enabled) {
      const { error } = await svc.from("user_roles").upsert({ user_id: id, role }, { onConflict: "user_id,role", ignoreDuplicates: true });
      if (error) { console.error(error); return json({ error: "Couldn't add the role." }, 500); }
    } else {
      if (role === "admin") {
        if (id === user.id) return json({ error: "You can't remove your own admin access." }, 400);
        const { count } = await svc.from("user_roles").select("user_id", { count: "exact", head: true }).eq("role", "admin");
        if ((count ?? 0) <= 1) return json({ error: "There must always be at least one admin." }, 400);
      }
      const { error } = await svc.from("user_roles").delete().eq("user_id", id).eq("role", role);
      if (error) { console.error(error); return json({ error: "Couldn't remove the role." }, 500); }
    }
    await svc.from("audit_log").insert({ actor_id: user.id, action: enabled ? "user.role_added" : "user.role_removed", target_type: "user", target_id: id, details: { role } });
    return json({ user: (await shape([id]))[0] ?? null });
  }

  return json({ error: "Unknown action." }, 400);
});
