import { sessionUser } from "@/lib/auth-session";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./errors";
import { compact, type AppRole } from "./types";

export async function getMyProfile() {
  const u = { user: await sessionUser() };
  if (!u.user) return null;
  return unwrap(
    await supabase.from("profiles").select("id, email, full_name, phone, suspended").eq("id", u.user.id).maybeSingle(),
  );
}

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
});

/** Never writes `suspended` — only admins can, via RPC. */
export async function updateMyProfile(input: z.infer<typeof profileUpdateSchema>) {
  const values = profileUpdateSchema.parse(input);
  const u = { user: await sessionUser() };
  if (!u.user) throw new Error("Please sign in to continue.");
  return unwrap(await supabase.from("profiles").update(compact(values)).eq("id", u.user.id).select("id").single());
}

/** Roles always come from the database, never local state. */
export async function getMyRoles(): Promise<AppRole[]> {
  const u = { user: await sessionUser() };
  if (!u.user) return [];
  const rows = unwrap(await supabase.from("user_roles").select("role").eq("user_id", u.user.id));
  return (rows ?? []).map((r) => r.role);
}

export async function setMyRole(role: "candidate" | "employer") {
  z.enum(["candidate", "employer"]).parse(role);
  unwrap(await supabase.rpc("set_my_role", { _role: role }));
}

// Candidate profile
export async function getMyCandidateProfile() {
  const u = { user: await sessionUser() };
  if (!u.user) return null;
  return unwrap(
    await supabase
      .from("candidate_profiles")
      .select("user_id, headline, city, state, market_slug, preferred_categories, resume_path, visible_to_employers, share_contact")
      .eq("user_id", u.user.id)
      .maybeSingle(),
  );
}

export const candidateProfileSchema = z.object({
  headline: z.string().trim().max(160).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  state: z.string().trim().max(40).nullable().optional(),
  market_slug: z.string().trim().max(80).nullable().optional(),
  preferred_categories: z.array(z.string().max(80)).max(31).optional(),
  resume_path: z.string().max(300).nullable().optional(),
  visible_to_employers: z.boolean().optional(),
  share_contact: z.boolean().optional(),
});

export async function upsertMyCandidateProfile(input: z.infer<typeof candidateProfileSchema>) {
  const values = candidateProfileSchema.parse(input);
  const u = { user: await sessionUser() };
  if (!u.user) throw new Error("Please sign in to continue.");
  return unwrap(
    await supabase.from("candidate_profiles").upsert({ ...compact(values), user_id: u.user.id }).select("user_id").single(),
  );
}
