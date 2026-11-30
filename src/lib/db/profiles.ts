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
const CANDIDATE_PROFILE_COLS =
  "user_id, headline, city, state, market_slug, preferred_categories, avatar_path, resume_path, resume_file_name, visible_to_employers, share_contact, summary, skills, job_titles, years_experience, experience, education, languages, certifications, resume_parse_status, resume_parsed_at, updated_at";

export async function getMyCandidateProfile() {
  const u = { user: await sessionUser() };
  if (!u.user) return null;
  return unwrap(
    await supabase
      .from("candidate_profiles")
      .select(CANDIDATE_PROFILE_COLS)
      .eq("user_id", u.user.id)
      .maybeSingle(),
  );
}

/** Parsed-resume fields an employer may read for a candidate who applied to their job (RLS enforces this). */
export async function getCandidateProfileForEmployer(candidateId: string) {
  return unwrap(
    await supabase
      .from("candidate_profiles")
      .select("summary, skills, job_titles, years_experience, experience, education, languages, certifications")
      .eq("user_id", candidateId)
      .maybeSingle(),
  );
}

const experienceRowSchema = z.object({
  title: z.string().trim().max(120),
  company: z.string().trim().max(120),
  location: z.string().trim().max(120),
  start: z.string().trim().max(20),
  end: z.string().trim().max(20),
  highlights: z.array(z.string().trim().max(300)).max(4),
});

const educationRowSchema = z.object({
  school: z.string().trim().max(120),
  degree: z.string().trim().max(120),
  year: z.string().trim().max(20),
});

export const candidateProfileSchema = z.object({
  headline: z.string().trim().max(160).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  state: z.string().trim().max(40).nullable().optional(),
  market_slug: z.string().trim().max(80).nullable().optional(),
  preferred_categories: z.array(z.string().max(80)).max(31).optional(),
  avatar_path: z.string().max(300).nullable().optional(),
  resume_path: z.string().max(300).nullable().optional(),
  resume_file_name: z.string().trim().max(160).regex(/^[^<>\\/]*$/, "Resume file name has unsupported characters").nullable().optional(),
  visible_to_employers: z.boolean().optional(),
  share_contact: z.boolean().optional(),
  summary: z.string().trim().max(1500).nullable().optional(),
  skills: z.array(z.string().trim().max(60)).max(40).optional(),
  job_titles: z.array(z.string().trim().max(60)).max(10).optional(),
  years_experience: z.number().min(0).max(60).nullable().optional(),
  experience: z.array(experienceRowSchema).max(15).optional(),
  education: z.array(educationRowSchema).max(10).optional(),
  languages: z.array(z.string().trim().max(60)).max(10).optional(),
  certifications: z.array(z.string().trim().max(120)).max(20).optional(),
  // resume_parse_status and resume_parsed_at are read-only — never accepted here.
});

export async function upsertMyCandidateProfile(input: z.infer<typeof candidateProfileSchema>) {
  const values = candidateProfileSchema.parse(input);
  const u = { user: await sessionUser() };
  if (!u.user) throw new Error("Please sign in to continue.");
  return unwrap(
    await supabase.from("candidate_profiles").upsert({ ...compact(values), user_id: u.user.id }).select("user_id").single(),
  );
}
