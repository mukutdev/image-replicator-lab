import type { ResumeContent } from "./resume-builder";

export function resumeStrength(c: ResumeContent) {
  const bullets = c.experience.flatMap((j) => j.bullets).filter((b) => b.trim());
  const sentences = c.summary
    .trim()
    .split(/[.!?]+(?:\s|$)/)
    .filter((s) => s.trim()).length;
  const completeSections =
    !!(
      c.name.trim() &&
      c.headline.trim() &&
      c.summary.trim() &&
      c.experience.length &&
      c.education.length &&
      c.skills.length &&
      c.languages.length
    ) &&
    c.experience.every(
      (j) =>
        j.title.trim() && j.company.trim() && j.bullets.length && j.bullets.every((b) => b.trim()),
    ) &&
    c.education.every((e) => e.school.trim()) &&
    [...c.skills, ...c.languages, ...c.certifications].every((s) => s.trim());
  const rules = [
    {
      points: 10,
      done: !!(c.name.trim() && c.email.trim() && c.phone.trim()),
      text: "Complete your contact details",
      section: "resume-contact",
    },
    { points: 10, done: !!c.headline.trim(), text: "Add a headline", section: "resume-contact" },
    {
      points: 15,
      done: sentences >= 2 && sentences <= 3,
      text: "Add a 2–3 sentence summary",
      section: "resume-summary",
    },
    // Dec 22: someone with one real job is not punished — 3+ bullets in one job count too (the AI never invents a second job).
    {
      points: 25,
      done:
        c.experience.filter((j) => j.bullets.filter((b) => b.trim()).length >= 2).length >= 2 ||
        c.experience.some((j) => j.bullets.filter((b) => b.trim()).length >= 3),
      text: "Add another job, or 3 bullets to your job",
      section: "resume-experience",
    },
    {
      points: 10,
      done: bullets.filter((b) => /\d/.test(b)).length >= 3,
      text: "Add numbers to three work achievements",
      section: "resume-experience",
    },
    {
      points: 10,
      done: c.education.some((e) => e.school.trim()),
      text: "Add your education or training",
      section: "resume-education",
    },
    {
      points: 10,
      done: c.skills.filter((s) => s.trim()).length >= 6,
      text: "Add at least six skills",
      section: "resume-skills",
    },
    {
      points: 10,
      done: completeSections && bullets.every((b) => b.length <= 300),
      text: bullets.some((b) => b.length > 300)
        ? "Shorten bullets over 300 characters"
        : "Complete your remaining sections",
      section: bullets.some((b) => b.length > 300)
        ? "resume-experience"
        : !c.languages.length
          ? "resume-languages"
          : "resume-contact",
    },
  ];
  const score = rules.reduce((sum, r) => sum + (r.done ? r.points : 0), 0);
  const next = rules.filter((r) => !r.done).sort((a, b) => b.points - a.points)[0];
  const missing = rules.filter((r) => !r.done).sort((a, b) => b.points - a.points);
  return {
    score,
    missing,
    label: score < 50 ? "Needs work" : score < 80 ? "Good" : "Strong",
    next,
    rules,
  };
}
