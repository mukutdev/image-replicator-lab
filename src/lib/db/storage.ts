import { supabase } from "@/integrations/supabase/client";
import { DbFriendlyError, unwrap } from "./errors";

const RESUME_TYPES: Record<string, "pdf" | "docx"> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};
const MAX_RESUME = 5 * 1024 * 1024;
const MAX_LOGO = 2 * 1024 * 1024;

/** Uploads to private `resumes` at `${userId}/${uuid}.pdf|.docx` and returns the path for candidate_profiles.resume_path. */
export async function uploadResume(file: File): Promise<string> {
  const ext = RESUME_TYPES[file.type];
  if (!ext) throw new DbFriendlyError("Please upload a PDF or Word (.docx) file.");
  if (file.size > MAX_RESUME) throw new DbFriendlyError("Resume must be under 5 MB.");
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new DbFriendlyError("Please sign in to continue.");
  const path = `${u.user.id}/${crypto.randomUUID()}.${ext}`;
  unwrap(await supabase.storage.from("resumes").upload(path, file, { contentType: file.type, upsert: false }));
  return path;
}

/** 60-second link; request a fresh one on every "Open resume" click. */
export const RESUME_LINK_SECONDS = 60;
export async function resumeSignedUrl(path: string): Promise<string> {
  return unwrap(await supabase.storage.from("resumes").createSignedUrl(path, RESUME_LINK_SECONDS))!.signedUrl;
}

/** Uploads to public `logos` at `${companyId}/${file}` and returns the public URL for companies.logo_url. */
export async function uploadLogo(companyId: string, file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) throw new DbFriendlyError("Logo must be PNG, JPG, WebP or SVG.");
  if (file.size > MAX_LOGO) throw new DbFriendlyError("Logo must be under 2 MB.");
  const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60);
  const path = `${companyId}/${Date.now()}-${safe}`;
  unwrap(await supabase.storage.from("logos").upload(path, file, { contentType: file.type, upsert: true }));
  return supabase.storage.from("logos").getPublicUrl(path).data.publicUrl;
}
