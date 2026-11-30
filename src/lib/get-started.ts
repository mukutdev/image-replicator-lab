export interface ChecklistItem { id: string; label: string; done: boolean; optional?: boolean; to: "/candidate/settings" | "/candidate/resume" | "/resume" | "/candidate/profile" | "/candidate/alerts" | "/employer/settings" | "/employer/company" | "/employer/jobs/new" | "/employer/matches" }
export function photoChecklist(path: string | null | undefined): ChecklistItem {
  return { id: "photo", label: "Add a profile photo · Optional", done: !!path, optional: true, to: "/candidate/profile" };
}
export function seekerChecklist(d: { name?: string | null | undefined; counts: { alerts: number }; profile: { has_resume: boolean; preferred_categories: string[]; visible_to_employers?: boolean | undefined } }): ChecklistItem[] {
  return [
    { id: "name", label: "Add your name", done: !!d.name?.trim() && !d.name.includes("@"), to: "/candidate/settings" },
    { id: "resume", label: "Upload your resume", done: d.profile.has_resume, to: "/resume" },
    { id: "fields", label: "Choose job fields", done: d.profile.preferred_categories.length > 0, to: "/candidate/profile" },
    { id: "visibility", label: 'Turn on “Let employers find me”', done: d.profile.visible_to_employers === true, to: "/candidate/profile" },
    { id: "alert", label: "Create a job alert", done: d.counts.alerts > 0, to: "/candidate/alerts" },
  ];
}
export function employerChecklist(d: { name?: string | null | undefined; companies: { id?: string; logo_url?: unknown; about?: unknown; description?: unknown }[]; jobs: unknown[] }, checkedMatches: boolean): ChecklistItem[] {
  return [
    { id: "name", label: "Add your name", done: !!d.name?.trim() && !d.name.includes("@"), to: "/employer/settings" },
    { id: "company", label: "Complete company profile", done: d.companies.some(c => !!c.logo_url && !!(c.about || c.description)), to: "/employer/company" },
    { id: "job", label: "Post your first job", done: d.jobs.length > 0, to: "/employer/jobs/new" },
    { id: "matches", label: "Check suggested candidates", done: checkedMatches, to: "/employer/matches" },
  ];
}