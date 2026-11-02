import { supabase } from "@/integrations/supabase/client";

export interface ResumeExperience {
  title: string;
  company: string;
  location: string;
  start: string;
  end: string;
  highlights: string[];
}

export interface ResumeEducation {
  school: string;
  degree: string;
  year: string;
}

export interface ParsedResumeProfile {
  headline: string | null;
  summary: string | null;
  skills: string[];
  job_titles: string[];
  years_experience: number | null;
  experience: ResumeExperience[];
  education: ResumeEducation[];
  languages: string[];
  certifications: string[];
}

export const RESUME_PARSE_FALLBACK = "We couldn't read your resume. Please try again in a minute.";

/** Thrown when the parser answers with its own friendly message. */
export class ResumeParseMessage extends Error {}

/**
 * Reads the signed-in seeker's current resume (candidate_profiles.resume_path)
 * and saves the parsed result. Takes 5-30 seconds.
 */
export async function parseMyResume(): Promise<ParsedResumeProfile> {
  const { data, error } = await supabase.functions.invoke("resume-parse", { body: {} });
  if (error) {
    let msg: string | undefined;
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      try {
        const j = await ctx.clone().json();
        msg = j?.message ?? j?.error;
      } catch {
        /* not json */
      }
    }
    throw new ResumeParseMessage(msg || RESUME_PARSE_FALLBACK);
  }
  if (data?.ok === false) throw new ResumeParseMessage(String(data.message ?? data.error ?? RESUME_PARSE_FALLBACK));
  return (data?.profile ?? {}) as ParsedResumeProfile;
}

/**
 * A parse stuck in "processing" for more than 3 minutes is treated as failed,
 * so the seeker gets a "Try again" button instead of a spinner forever.
 */
export const PROCESSING_STALE_MS = 3 * 60 * 1000;

export function isStaleProcessing(status: string | null | undefined, timestamp: string | null | undefined, now = Date.now()): boolean {
  if (status !== "processing" || !timestamp) return false;
  const t = Date.parse(timestamp);
  return Number.isFinite(t) && now - t > PROCESSING_STALE_MS;
}
