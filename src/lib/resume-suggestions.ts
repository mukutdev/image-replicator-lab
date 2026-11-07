import { diffWordsWithSpace } from "diff";
import type { ImproveTarget, ResumeContent } from "./resume-builder";

/** One reviewable part of an AI proposal. Keys: "headline", "summary", "skills", "job:<i>", or unchanged-only sections. */
export interface SuggestionPart {
  key: string;
  label: string;
  changed: boolean;
}

export type Decision = "accepted" | "rejected";

const norm = (s: string) => s.trim();
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => norm(x) === norm(b[i] ?? ""));
const jobLabel = (j: ResumeContent["experience"][number] | undefined, i: number) =>
  j ? [j.title, j.company].filter((s) => s.trim()).join(" · ") || `Job ${i + 1}` : `Job ${i + 1}`;

/** Lists the parts covered by an Improve call, in resume order, and whether each changed. */
export function suggestionParts(before: ResumeContent, after: ResumeContent, target: ImproveTarget, index?: number): SuggestionPart[] {
  const parts: SuggestionPart[] = [];
  const all = target === "all";
  if (all || target === "headline") parts.push({ key: "headline", label: "Headline", changed: norm(before.headline) !== norm(after.headline) });
  if (all || target === "summary") parts.push({ key: "summary", label: "Summary", changed: norm(before.summary) !== norm(after.summary) });
  if (all || target === "experience") {
    const idx = all ? before.experience.map((_, i) => i) : [index ?? 0];
    for (const i of idx) {
      const b = before.experience[i];
      const a = after.experience[i];
      if (!b) continue;
      parts.push({ key: `job:${i}`, label: jobLabel(b, i), changed: !!a && !sameList(b.bullets, a.bullets) });
    }
  }
  if (all || target === "skills") parts.push({ key: "skills", label: "Skills", changed: !sameList(before.skills, after.skills) });
  if (all) {
    parts.push({ key: "education", label: "Education", changed: false });
    if (before.languages.length) parts.push({ key: "languages", label: "Languages", changed: false });
    if (before.certifications.length) parts.push({ key: "certifications", label: "Certifications", changed: false });
  }
  return parts;
}

/** Applies only the given part of the proposal to the current resume. */
export function applyPart(current: ResumeContent, proposal: ResumeContent, key: string): ResumeContent {
  if (key === "headline") return { ...current, headline: proposal.headline };
  if (key === "summary") return { ...current, summary: proposal.summary };
  if (key === "skills") return { ...current, skills: [...proposal.skills] };
  if (key.startsWith("job:")) {
    const i = Number(key.slice(4));
    const p = proposal.experience[i];
    if (!p || !current.experience[i]) return current;
    return { ...current, experience: current.experience.map((j, k) => (k === i ? { ...j, bullets: [...p.bullets] } : j)) };
  }
  return current;
}

export const summaryLine = (parts: SuggestionPart[]) => {
  const c = parts.filter((p) => p.changed).length;
  const u = parts.length - c;
  return `${c} ${c === 1 ? "section" : "sections"} improved · ${u} unchanged`;
};

export interface DiffChunk { value: string; added?: boolean; removed?: boolean }
export const wordDiff = (a: string, b: string): DiffChunk[] =>
  diffWordsWithSpace(a, b).map((p) => ({ value: p.value, added: p.added, removed: p.removed }));

export function chipDiff(before: string[], after: string[]) {
  const has = (list: string[], v: string) => list.some((x) => x.trim().toLowerCase() === v.trim().toLowerCase());
  return {
    kept: after.filter((v) => has(before, v)),
    added: after.filter((v) => !has(before, v)),
    removed: before.filter((v) => !has(after, v)),
  };
}

/** Finds the section a tip talks about: job title/company first, then section words; null = top. */
export function tipTarget(tip: string, c: ResumeContent): string | null {
  const t = tip.toLowerCase();
  const job = c.experience.findIndex((j) => [j.company, j.title].some((s) => s.trim().length > 2 && t.includes(s.trim().toLowerCase())));
  if (job >= 0) return `resume-job-${job}`;
  const words: [RegExp, string][] = [
    [/\bsummary\b/, "resume-summary"], [/\bheadline\b|\bcontact\b|\bphone\b|\bemail\b|\blink/, "resume-contact"],
    [/\bskill/, "resume-skills"], [/\beducation\b|\bschool\b|\bdegree\b/, "resume-education"],
    [/\blanguage/, "resume-languages"], [/\bcertific/, "resume-certifications"],
    [/\bexperience\b|\bjob\b|\bbullet|\brole\b/, "resume-experience"],
  ];
  return words.find(([re]) => re.test(t))?.[1] ?? null;
}
