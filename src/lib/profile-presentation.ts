export interface ProfileExperience { title?: string | undefined; company?: string | undefined; location?: string | undefined; start?: string | null | undefined; end?: string | null | undefined; highlights?: string[] | undefined }
export interface ProfileEducation { school?: string | undefined; degree?: string | undefined; year?: string | undefined }
export interface ProfileContent {
  summary?: string | null | undefined;
  skills?: string[] | undefined;
  job_titles?: string[] | undefined;
  experience?: ProfileExperience[] | undefined;
  education?: ProfileEducation[] | undefined;
  languages?: string[] | undefined;
  certifications?: string[] | undefined;
}
export function profileSkills(skills: string[] = []) {
  const real = skills.filter(s => s.trim());
  return { shown: real.slice(0, 12), more: Math.max(0, real.length - 12) };
}
/** Order supplied by the profile is preserved; never infer an unrecorded qualification. */
export function profileDegree(education: ProfileEducation[] = []) {
  return education.find(row => row.degree?.trim())?.degree ?? null;
}
export function profileDates(start?: string | null, end?: string | null) {
  return [start, end].filter(Boolean).join(" – ");
}