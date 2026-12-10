import { authSession, sessionUser } from "@/lib/auth-session";
import { track } from "@/lib/site-analytics";
import { supabase } from "@/integrations/supabase/client";
import { DbFriendlyError, unwrap } from "./errors";

const RESUME_TYPES: Record<string, "pdf" | "docx"> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};
const MAX_RESUME = 5 * 1024 * 1024;
const MAX_LOGO = 2 * 1024 * 1024;

export type ProgressFn = (pct: number) => void;

/**
 * Uploads with real progress events (supabase-js has none) via XHR to the
 * Storage REST endpoint. Supports cancellation through the AbortSignal.
 */
export async function storageUpload(
  bucket: string,
  path: string,
  file: File,
  onProgress?: ProgressFn,
  signal?: AbortSignal,
): Promise<void> {
  const session = await authSession.get();
  const token = session?.access_token;
  const anonKey = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;
  const base = import.meta.env["VITE_SUPABASE_URL"] as string;
  if (!token) throw new DbFriendlyError("Please sign in to continue.");

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${base}/storage/v1/object/${bucket}/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", anonKey);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else {
        let msg = "The upload failed. Please try again.";
        try {
          const body = JSON.parse(xhr.responseText) as { message?: string; error?: string };
          if (body.message?.includes("maximum allowed size")) msg = "That file is too large.";
          else if (body.message) msg = body.message;
        } catch { /* keep default */ }
        reject(new DbFriendlyError(msg));
      }
    };
    xhr.onerror = () => reject(new DbFriendlyError("The upload failed. Check your connection and try again."));
    xhr.onabort = () => reject(new DbFriendlyError("Upload cancelled."));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    if (signal?.aborted) xhr.abort();
    else xhr.send(file);
  });
}

/** Uploads to private `resumes` at `${userId}/${uuid}.pdf|.docx` and returns the path for candidate_profiles.resume_path. */
export async function uploadResume(file: File, onProgress?: ProgressFn, signal?: AbortSignal): Promise<string> {
  const ext = RESUME_TYPES[file.type];
  if (!ext) throw new DbFriendlyError("Please upload a PDF or Word (.docx) file.");
  if (file.size > MAX_RESUME) throw new DbFriendlyError("Resume must be under 5 MB.");
  const u = { user: await sessionUser() };
  if (!u.user) throw new DbFriendlyError("Please sign in to continue.");
  const path = `${u.user.id}/${crypto.randomUUID()}.${ext}`;
  await storageUpload("resumes", path, file, onProgress, signal);
  track("resume_uploaded", { kind: ext });
  return path;
}

/** 30-second link; request a fresh one on every "Open resume" click. */
export const RESUME_LINK_SECONDS = 30;
export async function resumeSignedUrl(path: string): Promise<string> {
  const result = unwrap(await supabase.storage.from("resumes").createSignedUrl(path, RESUME_LINK_SECONDS));
  if (!result?.signedUrl) throw new DbFriendlyError("Couldn't open the resume. Please try again.");
  return result.signedUrl;
}

/** Uploads to public `logos` at `${companyId}/${file}` and returns the public URL for companies.logo_url. */
export async function uploadLogo(companyId: string, file: File, onProgress?: ProgressFn, signal?: AbortSignal): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new DbFriendlyError("Logo must be PNG, JPG or WebP.");
  if (file.size > MAX_LOGO) throw new DbFriendlyError("Logo must be under 2 MB.");
  const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60);
  const path = `${companyId}/${Date.now()}-${safe}`;
  await storageUpload("logos", path, file, onProgress, signal);
  return supabase.storage.from("logos").getPublicUrl(path).data.publicUrl;
}
