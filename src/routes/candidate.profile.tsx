import { ResumeViewer } from "@/components/employer/ResumeViewer";
import { ProfileCard, ProfileHeader, ProfileSections, ProfileSkeleton, ProfileStrengthRing, profileHeroButton } from "@/components/profiles/ProfilePresentation";
import { profileDegree } from "@/lib/profile-presentation";
import { ProfilePhoto } from "@/components/candidate/ProfilePhoto";
import { SHOW_UPCOMING } from "@/config/features";
import { PageContainer } from "@/components/app";
import { seekerDashboardQuery } from "@/lib/db/dashboards";
import { photoChecklist, seekerChecklist } from "@/lib/get-started";
import { profileProgress } from "@/lib/candidate-workspace";
import { resumeFileName } from "@/components/candidate/ResumeFileCard";
import { HelpTip } from "@/components/jobsanytime/HelpTip";
import { useRef, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, EyeOff, Pencil, ShieldCheck, Heart, CircleUserRound, BriefcaseBusiness } from "lucide-react";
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
  if (q.isLoading) return <PageContainer><ProfileSkeleton /></PageContainer>;
  if (q.isError) return <p role="alert" className="mx-auto max-w-3xl rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(q.error)}</p>;
  if (!q.data) return <div className="space-y-3"><p className="text-muted-foreground">Your profile could not be loaded.</p><Button onClick={() => void q.refetch()}>Try again</Button></div>;
  return <ProfileForm data={q.data} />;
}

function ProfileForm({ data }: { data: { p: Awaited<ReturnType<typeof getMyProfile>>; c: Awaited<ReturnType<typeof getMyCandidateProfile>> } }) {
  const { session } = Route.useRouteContext();
  const qc = useQueryClient();
  const c = data.c;
  const [editing, setEditing] = useState<string | null>(null);
  const dash = useQuery(seekerDashboardQuery(session.userId));
  const progress = profileProgress([...seekerChecklist({ name: data.p?.full_name, counts: { alerts: dash.data?.counts.alerts ?? 0 }, profile: { has_resume: !!c?.resume_path, preferred_categories: c?.preferred_categories ?? [], visible_to_employers: !!c?.visible_to_employers } }), photoChecklist(c?.avatar_path)]);
  const editSection = (id: string) => {
    setEditing(id);
    setTimeout(() => { const section = document.getElementById(id); section?.scrollIntoView({ block: "start", behavior: "instant" }); section?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input:not([disabled]), textarea")?.focus({ preventScroll: true }); }, 0);
  };
  const [form, setForm] = useState({
    name: data.p?.full_name || session.fullName || "", email: session.email, phone: data.p?.phone ?? "",
    city: c?.city ? `${c.city}${c.state ? `, ${c.state}` : ""}` : "", headline: c?.headline ?? "",
  });
  const resume = c?.resume_path ?? null;
  const [saving, setSaving] = useState(false);
  const [share, setShare] = useState(c ? !!c.share_contact : false);
  const [es, setEs] = useState<ExperienceSkillsValue>(() => toExperienceSkills(c));

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [prefCats, setPreferredCategories] = useState<CategoryValue[]>((c?.preferred_categories ?? []).map(toPref));
  const [visible, setVisible] = useState(!!c?.visible_to_employers);
  const [resumeHeadline, setResumeHeadline] = useState(c?.resume_parsed_at ? c.headline ?? "" : "");
  const snapshot = JSON.stringify({ form, share, es: cleanExperienceSkills(es), prefCats, visible });
  const [saved, setSaved] = useState(snapshot);
  const changed = snapshot !== saved;
  // Aron #9: "Done" only folded the section, so people clicked again and again looking for a save. Each open section
  // now has Save and Cancel; Cancel puts back the last saved values.
  const lastSaved = useRef({ form, share, es, prefCats, visible });
  const cancelEdit = () => {
    const v = lastSaved.current;
    setForm(v.form); setShare(v.share); setEs(v.es); setPreferredCategories(v.prefCats); setVisible(v.visible); setErrors({}); setEditing(null);
  };
  const saveAndClose = async () => { if (!changed) { setEditing(null); return; } if (await save()) setEditing(null); };

  const save = async (): Promise<boolean> => {
    const r = schema.safeParse(form);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      toast.error("Please fix the highlighted field.");
      return false;
    }
    if (es.years_experience.trim() !== "" && (Number.isNaN(Number(es.years_experience)) || Number(es.years_experience) < 0 || Number(es.years_experience) > 60)) {
      toast.error("Years of experience must be between 0 and 60.");
      return false;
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
      lastSaved.current = { form, share, es, prefCats, visible };
      toast.success("Profile saved");
      void qc.invalidateQueries({ queryKey: ["candidate"] });
      void qc.invalidateQueries({ queryKey: ["session-info"] });
      return true;
    } catch (e) {
      toast.error(friendlyError(e));
      return false;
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
    <PageContainer size="default" className="candidate-profile space-y-6">
      <ProfileHeader userId={session.userId} name={form.name || "Your profile"} headline={form.headline} location={form.city} years={es.years_experience} degree={profileDegree(es.education)} openToWork={visible}
        avatar={<span data-tour="profile-photo" className="inline-block rounded-full"><ProfilePhoto compact userId={session.userId} name={form.name} path={c?.avatar_path ?? null} /></span>}
        strength={<ProfileStrengthRing percent={progress.percent} />}
        actions={<Button variant="outline" className={profileHeroButton} onClick={() => editSection("about")}><Pencil className="size-4" />Edit profile</Button>} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="profile-stagger min-w-0 space-y-5">
      <EditableSection id="about" title="Personal details" icon={CircleUserRound} open={editing === "about"} onToggle={() => setEditing(editing === "about" ? null : "about")} onSave={saveAndClose} onCancel={cancelEdit} saving={saving} summary={<dl className="grid gap-2 sm:grid-cols-2"><Item k="Name" v={form.name || none} /><Item k="City" v={form.city || none} /><Item k="Headline" v={form.headline || none} wide /></dl>}>
        <div className="grid gap-4 sm:grid-cols-2">{f("name", "Full name")}{f("city", "City")}</div>
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="headline">Headline</Label>
          <p className="text-xs text-muted-foreground">e.g. Bookkeeper with 9 years in property management</p>
          <Textarea id="headline" rows={2} maxLength={160} value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
          {resumeHeadline ? <Button variant="link" className="min-h-11 h-auto whitespace-normal px-0 text-left" onClick={() => setForm(f => ({ ...f, headline: resumeHeadline }))}>Use the headline from my resume</Button> : null}
        </div>
      </EditableSection>

          {editing === "experience" ? (      <EditableSection id="experience" title="Edit experience & skills" open onToggle={() => setEditing(null)} onSave={saveAndClose} onCancel={cancelEdit} saving={saving} icon={BriefcaseBusiness} summary={null}>
        <div className="[&>section]:rounded-none [&>section]:border-0 [&>section]:bg-transparent [&>section]:p-0 [&>section>h2]:hidden"><ExperienceSkillsCard value={es} onChange={setEs} showParsedBanner={false} /></div>
      </EditableSection>
) : <ProfileSections content={es} onEdit={() => editSection("experience")} />}
        </div>
        <aside className="profile-stagger min-w-0 space-y-5">
      <ProfileCard tourTarget="profile-resume" title="Resume" icon={FileText} action={<Button asChild variant="outline" className="min-h-11"><Link to={resume ? "/candidate/resume" : "/resume"}>{resume ? "Update resume" : "Upload or build one"}</Link></Button>}>
        {resume ? <p className="flex min-w-0 items-center gap-2 text-sm text-ink"><FileText className="size-4 shrink-0 text-primary" aria-hidden /><span className="truncate">{resumeFileName(resume, c?.resume_file_name)}</span>{lastRead ? <span className="shrink-0 text-muted-foreground">· read {lastRead}</span> : null}</p> : <p className="text-sm text-muted-foreground">No resume yet.</p>}
        {resume ? <div className="mt-4"><ResumeViewer path={resume} name={form.name || "Your"} /></div> : null}
      </ProfileCard>

      <EditableSection id="privacy" title="Contact & privacy" icon={ShieldCheck} open={editing === "privacy"} onToggle={() => setEditing(editing === "privacy" ? null : "privacy")} onSave={saveAndClose} onCancel={cancelEdit} saving={saving} summary={<dl className="grid gap-2 sm:grid-cols-2"><Item k="Email" v={form.email} /><Item k="Phone" v={form.phone || none} /><Item k="Employers can find me" v={visible ? "Yes" : "No"} /><Item k="Share phone and email" v={share ? "Yes, when I apply" : "No"} /></dl>}>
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

      <EditableSection id="preferences" title="Job preferences" icon={Heart} open={editing === "preferences"} onToggle={() => setEditing(editing === "preferences" ? null : "preferences")} onSave={saveAndClose} onCancel={cancelEdit} saving={saving} summary={prefCats.length ? <div className="flex flex-wrap gap-1.5">{prefCats.map(p => <span key={p.category + (p.sub ?? "")} className="rounded-full bg-muted px-2.5 py-1 text-xs text-ink">{categoryLabel(p.category, p.sub)}</span>)}</div> : <p className="text-sm text-muted-foreground">No job fields chosen yet.</p>}>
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

          <ProfileCard title="Profile strength" icon={CircleUserRound}><p className="text-sm text-foreground">{progress.percent === 100 ? "Your profile is complete." : `${progress.percent}% complete`}</p>{progress.open.length ? <ul className="mt-3 space-y-2 text-sm">{progress.open.map(i => <li key={i.id}><Link to={i.to} className="text-profile-accent hover:underline">{i.label}</Link></li>)}</ul> : null}<p className="mt-4 text-xs leading-5 text-muted-foreground">Optional. Employers see your photo only after you apply to their job.</p></ProfileCard>
        </aside>
      </div>
      {changed ? <div className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 shadow-md lg:bottom-4"><p className="text-sm text-muted-foreground">Unsaved changes</p><Button className="min-h-11" loading={saving} loadingText="Saving…" onClick={() => void saveAndClose()}>Save changes</Button></div> : null}
    </PageContainer>
  );
}

function Item({ k, v, wide }: { k: string; v: ReactNode; wide?: boolean }) {
  return <div className={wide ? "min-w-0 sm:col-span-2" : "min-w-0"}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="break-words text-sm text-ink">{v}</dd></div>;
}

/** All editors retain unsaved state in ProfileForm; presentation only. */
function EditableSection({ id, title, summary, children, open = false, onToggle, onSave, onCancel, saving = false, icon }: { id: string; title: string; summary: ReactNode; children: ReactNode; open?: boolean; onToggle: () => void; onSave: () => void | Promise<void>; onCancel: () => void; saving?: boolean; icon?: import("lucide-react").LucideIcon }) {
  return <ProfileCard id={id} title={title} {...(icon ? { icon } : {})} action={open ? null : <Button variant="ghost" className="min-h-11 text-profile-accent" aria-expanded={open} onClick={onToggle}>Edit</Button>}>
    {open ? <>{children}<div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-border pt-4"><Button variant="outline" className="min-h-11" disabled={saving} onClick={onCancel}>Cancel</Button><Button className="min-h-11" loading={saving} loadingText="Saving…" onClick={() => void onSave()}>Save</Button></div></> : summary}
  </ProfileCard>;
}
