import { useState, type ReactNode } from "react";
import { Info, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ResumeEducation, ResumeExperience } from "@/lib/resume-parse";

export interface ExperienceSkillsValue {
  summary: string;
  years_experience: string; // kept as text while typing; parsed on save
  skills: string[];
  job_titles: string[];
  experience: ResumeExperience[];
  education: ResumeEducation[];
  languages: string[];
  certifications: string[];
}

export const emptyExperienceSkills: ExperienceSkillsValue = {
  summary: "",
  years_experience: "",
  skills: [],
  job_titles: [],
  experience: [],
  education: [],
  languages: [],
  certifications: [],
};

const LIMITS = { skills: 40, job_titles: 10, languages: 10, certifications: 20, experience: 15, education: 10, chip: 60 };

export function ExperienceSkillsCard({
  value,
  onChange,
  showParsedBanner,
}: {
  value: ExperienceSkillsValue;
  onChange: (v: ExperienceSkillsValue) => void;
  showParsedBanner: boolean;
}) {
  const set = (patch: Partial<ExperienceSkillsValue>) => onChange({ ...value, ...patch });
  const empty =
    !value.summary && !value.years_experience && !value.skills.length && !value.job_titles.length &&
    !value.experience.length && !value.education.length && !value.languages.length && !value.certifications.length;

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="mb-4 text-base font-semibold text-ink">Experience &amp; skills</h2>
      {showParsedBanner ? (
        <p className="mb-4 flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm text-ink">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          We filled this in from your resume. Please check it. You can edit anything.
        </p>
      ) : null}
      {empty ? (
        <p className="mb-4 text-sm text-muted-foreground">Upload your resume and we'll fill this in for you, or add details yourself.</p>
      ) : null}

      <div className="space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="es-summary">Summary</Label>
            <span className="nums text-xs text-muted-foreground">{value.summary.length}/1500</span>
          </div>
          <Textarea
            id="es-summary"
            rows={4}
            maxLength={1500}
            value={value.summary}
            onChange={(e) => set({ summary: e.target.value })}
            placeholder="A short paragraph about your work and what you're looking for."
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="es-years">Years of experience</Label>
          <Input
            id="es-years"
            type="number"
            min={0}
            max={60}
            step={0.5}
            className="max-w-32"
            value={value.years_experience}
            onChange={(e) => set({ years_experience: e.target.value })}
            placeholder="Optional"
          />
        </div>

        <ChipInput label="Skills" values={value.skills} max={LIMITS.skills} onChange={(skills) => set({ skills })} addLabel="Add skill" />
        <ChipInput label="Job titles" values={value.job_titles} max={LIMITS.job_titles} onChange={(job_titles) => set({ job_titles })} addLabel="Add job title" />

        <div className="space-y-2">
          <Label>Work experience</Label>
          <div className="space-y-3">
            {value.experience.map((row, i) => (
              <ExperienceRow
                key={i}
                row={row}
                onChange={(r) => set({ experience: value.experience.map((x, j) => (j === i ? r : x)) })}
                onRemove={() => set({ experience: value.experience.filter((_, j) => j !== i) })}
              />
            ))}
          </div>
          {value.experience.length < LIMITS.experience ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => set({ experience: [{ title: "", company: "", location: "", start: "", end: "", highlights: [] }, ...value.experience] })}
            >
              <Plus className="size-4" aria-hidden /> Add job
            </Button>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label>Education</Label>
          <div className="space-y-3">
            {value.education.map((row, i) => (
              <EducationRow
                key={i}
                row={row}
                onChange={(r) => set({ education: value.education.map((x, j) => (j === i ? r : x)) })}
                onRemove={() => set({ education: value.education.filter((_, j) => j !== i) })}
              />
            ))}
          </div>
          {value.education.length < LIMITS.education ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => set({ education: [...value.education, { school: "", degree: "", year: "" }] })}
            >
              <Plus className="size-4" aria-hidden /> Add education
            </Button>
          ) : null}
        </div>

        <ChipInput label="Languages" values={value.languages} max={LIMITS.languages} onChange={(languages) => set({ languages })} addLabel="Add language" />
        <ChipInput label="Certifications" values={value.certifications} max={LIMITS.certifications} onChange={(certifications) => set({ certifications })} addLabel="Add certification" />
      </div>
    </section>
  );
}

function ChipInput({ label, values, max, onChange, addLabel }: { label: string; values: string[]; max: number; onChange: (v: string[]) => void; addLabel: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim().slice(0, LIMITS.chip);
    if (!v) return;
    if (values.some((x) => x.toLowerCase() === v.toLowerCase()) || values.length >= max) {
      setDraft("");
      return;
    }
    onChange([...values, v]);
    setDraft("");
  };
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {values.length ? (
        <div className="flex flex-wrap gap-2">
          {values.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs font-medium text-ink">
              {v}
              <button type="button" aria-label={`Remove ${v}`} className="text-muted-foreground hover:text-ink" onClick={() => onChange(values.filter((x) => x !== v))}>
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      {values.length < max ? (
        <div className="flex gap-2">
          <Input
            value={draft}
            maxLength={LIMITS.chip}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder={addLabel}
            aria-label={addLabel}
          />
          <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={add} disabled={!draft.trim()}>
            Add
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function RowShell({ onRemove, children }: { onRemove: () => void; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="space-y-2">{children}</div>
      <button type="button" className="mt-2 text-xs font-medium text-muted-foreground hover:text-destructive" onClick={onRemove}>
        Remove
      </button>
    </div>
  );
}

function ExperienceRow({ row, onChange, onRemove }: { row: ResumeExperience; onChange: (r: ResumeExperience) => void; onRemove: () => void }) {
  const set = (patch: Partial<ResumeExperience>) => onChange({ ...row, ...patch });
  const setHighlight = (i: number, v: string) => onChange({ ...row, highlights: row.highlights.map((h, j) => (j === i ? v : h)) });
  return (
    <RowShell onRemove={onRemove}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input value={row.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="Job title" aria-label="Job title" />
        <Input value={row.company} maxLength={120} onChange={(e) => set({ company: e.target.value })} placeholder="Company" aria-label="Company" />
        <Input value={row.location} maxLength={120} onChange={(e) => set({ location: e.target.value })} placeholder="Location" aria-label="Location" />
        <div className="flex gap-2">
          <Input value={row.start} maxLength={20} onChange={(e) => set({ start: e.target.value })} placeholder="2023" aria-label="Start" />
          <Input value={row.end} maxLength={20} onChange={(e) => set({ end: e.target.value })} placeholder="Present" aria-label="End" />
        </div>
      </div>
      {row.highlights.map((h, i) => (
        <div key={i} className="flex gap-2">
          <Input value={h} maxLength={300} onChange={(e) => setHighlight(i, e.target.value)} placeholder={`Highlight ${i + 1}`} aria-label={`Highlight ${i + 1}`} />
          <Button type="button" variant="ghost" size="icon" aria-label="Remove highlight" onClick={() => set({ highlights: row.highlights.filter((_, j) => j !== i) })}>
            <X className="size-4" aria-hidden />
          </Button>
        </div>
      ))}
      {row.highlights.length < 4 ? (
        <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => set({ highlights: [...row.highlights, ""] })}>
          + Add highlight
        </button>
      ) : null}
    </RowShell>
  );
}

function EducationRow({ row, onChange, onRemove }: { row: ResumeEducation; onChange: (r: ResumeEducation) => void; onRemove: () => void }) {
  const set = (patch: Partial<ResumeEducation>) => onChange({ ...row, ...patch });
  return (
    <RowShell onRemove={onRemove}>
      <div className="grid gap-2 sm:grid-cols-3">
        <Input value={row.school} maxLength={120} onChange={(e) => set({ school: e.target.value })} placeholder="School" aria-label="School" />
        <Input value={row.degree} maxLength={120} onChange={(e) => set({ degree: e.target.value })} placeholder="Degree" aria-label="Degree" />
        <Input value={row.year} maxLength={20} onChange={(e) => set({ year: e.target.value })} placeholder="Year" aria-label="Year" />
      </div>
    </RowShell>
  );
}
