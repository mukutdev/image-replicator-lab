import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { button, layout, strong } from "./email.ts";

// B7: emails a team invite. Only the company owner (or an admin) can send it, for an open invite of their company.
//   { invite_id } -> { ok }
const SITE = Deno.env.get("SITE_URL") ?? "https://jobsanytime.mukutdev.site";
const SENDER_EMAIL = Deno.env.get("BREVO_SENDER_EMAIL") ?? "noreply@jobsanytime.ai";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const svc = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Please sign in again." }, 401);

  const body = await req.json().catch(() => ({}));
  const inviteId = String(body.invite_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(inviteId)) return json({ error: "Invite not found." }, 404);
  const { data: inv } = await svc.from("company_invites").select("id, company_id, email, accepted_at, revoked_at, created_at, companies(name)").eq("id", inviteId).maybeSingle();
  if (!inv || inv.accepted_at || inv.revoked_at) return json({ error: "Invite not found." }, 404);
  const { data: owner } = await svc.from("company_members").select("user_id").eq("company_id", inv.company_id).eq("user_id", user.id).eq("member_role", "owner").maybeSingle();
  const { data: isAdmin } = await svc.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (!owner && !isAdmin) return json({ error: "Only the account owner can send invites." }, 403);

  const { data: me } = await svc.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  // deno-lint-ignore no-explicit-any
  const company = String((inv as any).companies?.name ?? "a company");
  const who = String(me?.full_name ?? "").trim();
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) return json({ error: "Email isn't set up yet." }, 503);
  const html = layout({
    site: SITE, preheader: `Join ${company} on JobsAnytime.`, eyebrow: "Team invite", title: `Join ${company} on JobsAnytime`,
    intro: `${who ? strong(who) : "Your colleague"} invited you to join ${strong(company)}'s hiring team on JobsAnytime. You'll see the same jobs, applicants and messages.`,
    action: button("Accept invite", `${SITE}/signup?as=employer`),
    note: `Create your login (choose Employer) or sign in with this email address, ${inv.email}, and you will join the team automatically. The invite is valid for 14 days.`,
    footer: "You&rsquo;re receiving this because someone invited this email address to their team on JobsAnytime.",
  });
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "JobsAnytime", email: SENDER_EMAIL }, to: [{ email: inv.email }], subject: who ? `${who} invited you to join ${company} on JobsAnytime` : `You're invited to join ${company} on JobsAnytime`, htmlContent: html, tags: ["team_invite"] }),
  });
  if (!res.ok) { console.error("brevo", res.status, (await res.text()).slice(0, 300)); return json({ error: "The invite was saved but the email couldn't be sent. Try Resend." }, 502); }
  return json({ ok: true });
});
