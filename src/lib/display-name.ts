/** Display identities without substituting private email addresses. */
export function displayName(name: string | null | undefined, fallback = "Job seeker"): string {
  const clean = name?.trim();
  return clean && !clean.includes("@") && clean.toLowerCase() !== "candidate" ? clean : fallback;
}