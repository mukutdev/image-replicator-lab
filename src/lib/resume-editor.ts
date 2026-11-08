import type { ResumeContent } from "./resume-builder";
import { resumeStrength } from "./resume-strength";

export function resumeSectionCompletion(c: ResumeContent) {
  const { rules } = resumeStrength(c);
  return {
    "resume-contact": !!rules[0]?.done && !!rules[1]?.done,
    "resume-summary": !!rules[2]?.done,
    "resume-experience": !!rules[3]?.done,
    "resume-education": !!rules[5]?.done,
    "resume-skills": !!rules[6]?.done,
    "resume-languages": c.languages.some((v) => !!v.trim()) && c.certifications.some((v) => !!v.trim()),
  };
}

export function bulletCounterState(length: number): "hidden" | "warning" | "over" {
  return length > 300 ? "over" : length > 250 ? "warning" : "hidden";
}

export function insertBullet(bullets: string[], index: number) {
  return { bullets: [...bullets.slice(0, index + 1), "", ...bullets.slice(index + 1)], focus: index + 1 };
}

export function removeEmptyBullet(bullets: string[], index: number) {
  if (bullets[index] !== "") return null;
  return { bullets: bullets.filter((_, i) => i !== index), focus: Math.max(0, index - 1) };
}