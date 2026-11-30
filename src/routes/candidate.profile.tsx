import { ProfilePhoto } from "@/components/candidate/ProfilePhoto";
import { SHOW_UPCOMING } from "@/config/features";
import { FormLayout, PageContainer, SectionCard } from "@/components/app";
import { seekerDashboardQuery } from "@/lib/db/dashboards";
import { photoChecklist, seekerChecklist } from "@/lib/get-started";
import { profileProgress } from "@/lib/candidate-workspace";
import { resumeFileName } from "@/components/candidate/ResumeFileCard";
import { HelpTip } from "@/components/jobsanytime/HelpTip";
import { useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { ChoiceChip, PageHeader, toggleIn } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { pageHead } from "@/lib/seo";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ExperienceSkillsCard, emptyExperienceSkills, type ExperienceSkillsValue } from "@/components/jobsanytime/ExperienceSkillsCard";
import { getMyCandidateProfile, getMyProfile, updateMyProfile, upsertMyCandidateProfile } from "@/lib/db/profiles";
import { friendlyError } from "@/lib/db/errors";
import { findMarket } from "@/mocks/markets";
import type { CategoryValue } from "@/components/jobsanytime/CategoryPicker";
import { CategoryPicker } from "@/components/jobsanytime";
import { categoryLabel } from "@/config/categories";


export const Route = createFileRoute("/candidate/profile")({
  head: () => pageHead("Profile", "Personal details, work preferences and privacy settings."),
  component: ProfilePage,
});

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  phone: z.string().trim().max(30).regex(/^[\d\s()+.-]*$/, "Use digits only, e.g. 732 555 0100"),
  city: z.string().trim().max(80).refine((v) => !v || /^[^,]+,\s*[A-Za-z]{2}$/.test(v), "Use “City, ST”, e.g. Lakewood, NJ"),
  headline: z.string().trim().max(160),
});

const toPref = (v: string): CategoryValue => { const [category, sub] = v.split("/"); return sub ? { category: category ?? "", sub } : { category: category ?? "" }; };
const fromPref = (p: CategoryValue) => (p.sub ? `${p.category}/${p.sub}` : p.category);
const resumeName = (path: string) => (path.endsWith(".docx") ? "Resume (Word)" : "Resume (PDF)");
const profileKey = ["candidate", "profile"] as const;

type CandidateProfile = NonNullable<Awaited<ReturnType<typeof getMyCandidateProfile>>>;

const toExperienceSkills = (c: CandidateProfile | null): ExperienceSkillsValue => ({
  summary: c?.summary ?? "",
  years_experience: c?.years_experience != null ? String(c.years_experience) : "",
  skills: c?.skills ?? [],
  job_titles: c?.job_titles ?? [],
  experience: (c?.experience ?? []) as unknown as ExperienceSkillsValue["experience"],
  education: (c?.education ?? []) as unknown as ExperienceSkillsValue["education"],
  languages: c?.languages ?? [],
  certifications: c?.certifications ?? [],
});

/** Drop empty rows/chips and clamp limits before saving. */
const cleanExperienceSkills = (v: ExperienceSkillsValue) => ({
  summary: v.summary.trim() || null,
  years_experience: v.years_experience.trim() === "" ? null : Math.min(60, Math.max(0, Number(v.years_experience) || 0)),
  skills: v.skills.map((s) => s.trim()).filter(Boolean).slice(0, 40),
  job_titles: v.job_titles.map((s) => s.trim()).filter(Boolean).slice(0, 10),
  experience: v.experience
    .map((r) => ({ ...r, highlights: r.highlights.map((h) => h.trim()).filter(Boolean).slice(0, 4) }))
    .filter((r) => r.title.trim() || r.company.trim())
    .slice(0, 15),
  education: v.education.filter((r) => r.school.trim() || r.degree.trim()).slice(0, 10),
  languages: v.languages.map((s) => s.trim()).filter(Boolean).slice(0, 10),
  certifications: v.certifications.map((s) => s.trim()).filter(Boolean).slice(0, 20),
});

function ProfilePage() {
  const { session } = Route.useRouteContext();
  const q = useQuery({ queryKey: [...profileKey, session.userId], queryFn: async () => { const [p, c] = await Promise.all([getMyProfile(), getMyCandidateProfile()]); return { p, c }; } });
  if (q.isLoading) return <div className="space-y-4 px-4 py-6 sm:px-6 lg:px-8">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}</div>;
  if (q.isError) return <p role="alert" className="mx-auto max-w-3xl rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(q.error)}</p>;
  if (!q.data) return <div className="space-y-3"><p className="text-muted-foreground">Your profile could not be loaded.</p><Button onClick={() => void q.refetch()}>Try again</Button></div>;
  return <ProfileForm data={q.data} />;
}

function ProfileForm({ data }: { data: { p: Awaited<ReturnType<typeof getMyProfile>>; c: Awaited<ReturnType<typeof getMyCandidateProfile>> } }) {
  const { session } = Route.useRouteContext();
  const qc = useQueryClient();
  const c = data.c;
  const [form, setForm] = useState({
    name: data.p?.full_name ?? "", email: session.email, phone: data.p?.phone ?? "",
    city: c?.city ? `${c.city}${c.state ? `, ${c.state}` : ""}` : "", headline: c?.headline ?? "",
  });
  const resume = c?.resume_path ?? null;
  const [saving, setSaving] = useState(false);
  const [share, setShare] = useState(!!c?.share_contact);
  const [es, setEs] = useState<ExperienceSkillsValue>(() => toExperienceSkills(c));

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [prefCats, setPreferredCategories] = useState<CategoryValue[]>((c?.preferred_categories ?? []).map(toPref));
  const [visible, setVisible] = useState(!!c?.visible_to_employers);
  const [resumeHeadline, setResumeHeadline] = useState(c?.resume_parsed_at ? c.headline ?? "" : "");
  const snapshot = JSON.stringify({ form, share, es: cleanExperienceSkills(es), prefCats, visible });
  const [saved, setSaved] = useState(snapshot);
  const changed = snapshot !== saved;

  const save = async () => {
    const r = schema.safeParse(form);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    if (es.years_experience.trim() !== "" && (Number.isNaN(Number(es.years_experience)) || Number(es.years_experience) < 0 || Number(es.years_experience) > 60)) {
      toast.error("Years of experience must be between 0 and 60.");
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const [city, state] = r.data.city ? r.data.city.split(",").map((x) => x.trim()) : [null, null];
      await updateMyProfile({ full_name: r.data.name, phone: r.data.phone || null });
      await upsertMyCandidateProfile({
        headline: r.data.headline || null, city: city || null, state: state ? state.toUpperCase() : null,
        market_slug: r.data.city ? findMarket(r.data.city)?.slug ?? null : null,
        preferred_categories: prefCats.map(fromPref).slice(0, 31),
        visible_to_employers: visible, share_contact: share,
        ...cleanExperienceSkills(es),
      });
      setSaved(snapshot);
      toast.success("Profile saved");
      void qc.invalidateQueries({ queryKey: ["candidate"] });
      void qc.invalidateQueries({ queryKey: ["session-info"] });
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  const f = (k: keyof typeof form, label: string, type = "text") => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} type={type} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} aria-invalid={!!errors[k]} />
      {errors[k] ? <p className="text-xs text-destructive">{errors[k]}</p> : null}
    </div>
  );

  const lastRead = c?.resume_parsed_at
    ? new Date(c.resume_parsed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : null;
  const none = <span className="text-muted-foreground">Not added yet</span>;
  const yrs = es.years_experience.trim();

  return (
    <PageContainer size="default" className="candidate-profile space-y-4">
      <PageHeader title="Profile" description="What employers see when you apply or when they find you." />
      <ProfilePhoto userId={session.userId} name={form.name} path={c?.avatar_path ?? null} />
      <FormLayout className="[&>div]:space-y-4" aside={<ProfileAside userId={session.userId} name={data.p?.full_name ?? ""} c={c} />}>

      <EditableSection id="about" title="About you" summary={<dl className="grid gap-2 sm:grid-cols-2"><Item k="Name" v={form.name || none} /><Item k="City" v={form.city || none} /><Item k="Headline" v={form.headline || none} wide /></dl>}>
        <div className="grid gap-4 sm:grid-cols-2">{f("name", "Full name")}{f("city", "City")}</div>
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="headline">Headline</Label>
          <p className="text-xs text-muted-foreground">e.g. Bookkeeper with 9 years in property management</p>
          <Textarea id="headline" rows={2} maxLength={160} value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
          {resumeHeadline ? <Button variant="link" className="min-h-11 h-auto whitespace-normal px-0 text-left" onClick={() => setForm(f => ({ ...f, headline: resumeHeadline }))}>Use the headline from my resume</Button> : null}
        </div>
      </EditableSection>

      <EditableSection id="privacy" title="Contact & privacy" summary={<dl className="grid gap-2 sm:grid-cols-2"><Item k="Email" v={form.email} /><Item k="Phone" v={form.phone || none} /><Item k="Employers can find me" v={visible ? "Yes" : "No"} /><Item k="Share phone and email" v={share ? "Yes, when I apply" : "No"} /></dl>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" value={form.email} disabled /><p className="text-xs text-muted-foreground">Your sign-in email.</p></div>
          {f("phone", "Phone", "tel")}
        </div>
        <div className="mt-5 flex items-start gap-3 border-t border-border pt-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-ink">{visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</span>
          <div className="flex-1">
            <Label htmlFor="visible" className="text-sm font-semibold text-ink">Let employers find me</Label><HelpTip text="Employers can find your first name and last initial, headline, city, skills and work history. Your full name and resume are shared when you apply." />
            <p className="text-sm text-muted-foreground">{visible ? "Employers can find your profile and invite you to apply." : "Only employers you apply to can see your profile."}</p>
          </div>
          <Switch id="visible" checked={visible} onCheckedChange={setVisible} />
        </div>
        <div className="mt-4 flex items-start gap-3 border-t border-border pt-4">
          <div className="flex-1">
            <Label htmlFor="share" className="text-sm font-semibold text-ink">Share my phone and email</Label><HelpTip text="Employers you apply to can see your phone and email when enabled. Otherwise they can message you on JobsAnytime." />
            <p className="text-sm text-muted-foreground">{share ? "Employers you apply to can see your phone and email." : "Employers can only reach you through JobsAnytime."}</p>
          </div>
          <Switch id="share" checked={share} onCheckedChange={setShare} />
        </div>
      </EditableSection>

      <EditableSection id="preferences" title="Job preferences" summary={prefCats.length ? <div className="flex flex-wrap gap-1.5">{prefCats.map(p => <span key={p.category + (p.sub ?? "")} className="rounded-full bg-muted px-2.5 py-1 text-xs text-ink">{categoryLabel(p.category, p.sub)}</span>)}</div> : <p className="text-sm text-muted-foreground">No job fields chosen yet.</p>}>
        <div className="space-y-2">
          <Label>Preferred categories</Label>
          <CategoryPicker value={undefined} onChange={(v) => { if (!prefCats.some((p) => p.category === v.category && p.sub === v.sub)) setPreferredCategories([...prefCats, v]); }} />
          <div className="flex flex-wrap gap-2">
            {prefCats.map((p) => (
              <button key={p.category + (p.sub ?? "")} type="button" onClick={() => setPreferredCategories(prefCats.filter((x) => x !== p))} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs font-medium text-ink hover:border-primary">
                {categoryLabel(p.category, p.sub)}<span aria-label="Remove">×</span>
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">We use these as one signal when matching you to jobs. Email alerts are managed in Job alerts.{SHOW_UPCOMING ? " WhatsApp alerts coming soon." : ""}</p>
        </div>
      </EditableSection>

      <EditableSection id="experience" title="Experience & skills" bare summary={<div className="space-y-2 text-sm"><p className="text-ink">{yrs ? `${yrs} ${yrs === "1" ? "year" : "years"} of experience` : none}{es.experience.length ? ` · ${es.experience.length} ${es.experience.length === 1 ? "job" : "jobs"}` : ""}</p>{es.skills.length ? <div className="flex flex-wrap gap-1.5">{es.skills.slice(0, 8).map(sk => <span key={sk} className="rounded-md bg-muted px-2 py-1 text-xs text-foreground">{sk}</span>)}{es.skills.length > 8 ? <span className="px-1 py-1 text-xs text-muted-foreground">+{es.skills.length - 8}</span> : null}</div> : null}</div>}>
        <ExperienceSkillsCard value={es} onChange={setEs} showParsedBanner={false} />
      </EditableSection>

      <SectionCard title="Resume" action={<Button asChild variant="outline" className="min-h-11"><Link to={resume ? "/candidate/resume" : "/resume"}>{resume ? "Update resume" : "Upload or build one"}</Link></Button>}>
        {resume ? <p className="flex min-w-0 items-center gap-2 text-sm text-ink"><FileText className="size-4 shrink-0 text-primary" aria-hidden /><span className="truncate">{resumeFileName(resume, c?.resume_file_name)}</span>{lastRead ? <span className="shrink-0 text-muted-foreground">· read {lastRead}</span> : null}</p> : <p className="text-sm text-muted-foreground">No resume yet.</p>}
      </SectionCard>

      {changed ? <div className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 shadow-md lg:bottom-4"><p className="text-sm text-muted-foreground">Unsaved changes</p><Button className="min-h-11" loading={saving} loadingText="Saving…" onClick={() => void save()}>Save changes</Button></div> : null}
      </FormLayout>
    </PageContainer>
  );
}

function Item({ k, v, wide }: { k: string; v: ReactNode; wide?: boolean }) {
  return <div className={wide ? "min-w-0 sm:col-span-2" : "min-w-0"}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="break-words text-sm text-ink">{v}</dd></div>;
}

/** Summary first; "Edit" opens the fields inline. Changes are kept until saved from the sticky bar. */
function EditableSection({ id, title, summary, children, bare }: { id: string; title: string; summary: ReactNode; children: ReactNode; bare?: boolean }) {
  const [editing, setEditing] = useState(false);
  return <div id={id} className="scroll-mt-24"><SectionCard title={title} bodyClassName={editing && bare ? "p-0" : undefined} action={<Button variant={editing ? "ghost" : "outline"} className="min-h-11" aria-expanded={editing} onClick={() => setEditing(e => !e)}>{editing ? "Done" : "Edit"}</Button>}>
    {editing ? children : summary}
  </SectionCard></div>;
}

/** Sticky right column (≥1280px): strength from the saved profile + what employers see. */
function ProfileAside({ userId, name, c }: { userId: string; name: string; c: CandidateProfile | null | undefined }) {
  const dash = useQuery(seekerDashboardQuery(userId));
  const progress = profileProgress([...seekerChecklist({
    name, counts: { alerts: dash.data?.counts.alerts ?? 0 },
    profile: { has_resume: !!c?.resume_path, preferred_categories: c?.preferred_categories ?? [], visible_to_employers: !!c?.visible_to_employers },
  }), photoChecklist(c?.avatar_path)]);
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const shownName = parts.length ? `${parts[0]}${parts.length > 1 ? ` ${(parts[parts.length - 1]?.[0] ?? "")}.` : ""}` : "Your name";
  const skills = (c?.skills ?? []).slice(0, 6);
  return <>
    <SectionCard title="Profile strength">
      <div className="flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress.percent}%` }} /></div><span className="nums text-sm font-semibold text-ink">{progress.percent}%</span></div>
      {progress.percent < 100 ? <ul className="mt-3 space-y-1.5 text-sm">{progress.open.map((i) => <li key={i.id}><Link to={i.to} className="text-primary hover:underline">{i.label}</Link></li>)}</ul> : <p className="mt-3 text-sm text-ink">Your profile is complete.</p>}
      <p className="mt-3 text-sm text-muted-foreground">{c?.avatar_path ? "Photo added · Optional" : "Add a profile photo · Optional"}</p>
    </SectionCard>
    <SectionCard title="What employers see">
      <p className="font-semibold text-ink">{shownName}</p>
      {c?.headline ? <p className="mt-0.5 text-sm text-foreground">{c.headline}</p> : null}
      {c?.city ? <p className="mt-1 text-sm text-muted-foreground">{[c.city, c.state].filter(Boolean).join(", ")}</p> : null}
      {skills.length ? <div className="mt-3 flex flex-wrap gap-1.5">{skills.map((k) => <span key={k} className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-medium text-ink">{k}</span>)}</div> : null}
      <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">{c?.visible_to_employers ? "Employers can find you in search and invite you to apply." : "Only employers you apply to can see your profile."}</p>
    </SectionCard>
  </>;
}
