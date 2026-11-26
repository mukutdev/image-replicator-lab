const FALLBACK_RESUME_NAME = "Resume.pdf";

/** Original upload name accepted by candidate_profiles.resume_file_name. */
export function cleanResumeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop()?.replace(/[<>]/g, "").trim().slice(0, 160);
  return base || FALLBACK_RESUME_NAME;
}

/** Never expose the random storage path as the seeker's resume name. */
export function displayResumeFileName(original: string | null | undefined): string {
  return original?.trim() || FALLBACK_RESUME_NAME;
}
