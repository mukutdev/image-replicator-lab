import { SHOW_UPCOMING } from "@/config/features";
import { PageContainer } from "@/components/app";
import { HelpTip } from "@/components/jobsanytime/HelpTip";
import { useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, EyeOff, Loader2 } from "lucide-react";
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
import { ResumeUploadBox } from "@/components/jobsanytime/ResumeUploadBox";
import { ExperienceSkillsCard, emptyExperienceSkills, type ExperienceSkillsValue } from "@/components/jobsanytime/ExperienceSkillsCard";
import { getMyCandidateProfile, getMyProfile, updateMyProfile, upsertMyCandidateProfile } from "@/lib/db/profiles";
import { friendlyError } from "@/lib/db/errors";
import { isStaleProcessing, parseMyResume } from "@/lib/resume-parse";
import { findMarket } from "@/mocks/markets";
import type { CategoryValue } from "@/components/jobsanytime/CategoryPicker";
import { CategoryPicker } from "@/components/jobsanytime";
import { categoryLabel } from "@/config/categories";


export const Route = createFileRoute("/candidate/profile")({
  head: () => pageHead("Profile & resume", "Personal details, work preferences and privacy settings."),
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
  if (q.isLoading) return <div className="mx-auto max-w-3xl space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}</div>;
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
  const [resume, setResume] = useState<string | null>(c?.resume_path ?? null);
  const [saving, setSaving] = useState(false);
  const [share, setShare] = useState(!!c?.share_contact);
  const [es, setEs] = useState<ExperienceSkillsValue>(() => toExperienceSkills(c));
  const [parsedBanner, setParsedBanner] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [prefCats, setPreferredCategories] = useState<CategoryValue[]>((c?.preferred_categories ?? []).map(toPref));
  const [visible, setVisible] = useState(!!c?.visible_to_employers);
  const [resumeHeadline, setResumeHeadline] = useState(c?.resume_parsed_at ? c.headline ?? "" : "");
  const snapshot = JSON.stringify({ form, share, es: cleanExperienceSkills(es), prefCats, visible });
  const [saved, setSaved] = useState(snapshot);
  const changed = snapshot !== saved;

  const runParse = async () => {
    setParsing(true);
    setParseError(null);
    try {
      const result = await parseMyResume();
      const fresh = await getMyCandidateProfile();
      setEs(toExperienceSkills(fresh));
      setParsedBanner(true);
      setResumeHeadline(result.headline ?? fresh?.headline ?? "");
      setForm((f) => (f.headline ? f : { ...f, headline: result.headline ?? fresh?.headline ?? f.headline }));
      void qc.invalidateQueries({ queryKey: ["candidate"] });
      toast.success("Resume read — check the details below.");
    } catch (e) {
      setParseError(e instanceof Error ? e.message : "We couldn't read your resume. Please try again in a minute.");
    } finally {
      setParsing(false);
    }
  };

  const onResume = async (path: string) => {
    await upsertMyCandidateProfile({ resume_path: path });
    setResume(path);
    toast.success("Resume uploaded");
    void qc.invalidateQueries({ queryKey: ["candidate"] });
    void runParse();
  };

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

  const staleProcessing = isStaleProcessing(c?.resume_parse_status, c?.resume_parsed_at ?? c?.updated_at);
  const lastRead = c?.resume_parsed_at
    ? new Date(c.resume_parsed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : null;

  return (
    <PageContainer size="default" className="candidate-profile">
      <PageHeader title="Profile & resume" />
      <div className="grid items-start gap-6 md:grid-cols-[170px_minmax(0,1fr)]">
      <nav aria-label="Profile sections" className="sticky top-16 z-20 flex flex-wrap gap-1 bg-background py-2 md:flex-col">{([["personal", "Personal"], ["resume", "Resume"], ["experience", "Experience & skills"], ["preferences", "Job preferences"], ["privacy", "Privacy"]] as const).map(([id, label]) => <Button key={id} asChild variant="ghost" className="min-h-11 justify-start"><Link to="/candidate/profile" hash={id}>{label}</Link></Button>)}</nav>
      <div className="min-w-0 space-y-6">

      <Card id="personal" title="Personal">
        <div className="grid gap-4 sm:grid-cols-2">
          {f("name", "Full name")}
          <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" value={form.email} disabled /><p className="text-xs text-muted-foreground">Your sign-in email.</p></div>
          {f("phone", "Phone", "tel")}
          {f("city", "City")}
        </div>
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="headline">Headline</Label>
          <p className="text-xs text-muted-foreground">e.g. Bookkeeper with 9 years in property management</p>
          <Textarea id="headline" rows={2} maxLength={160} value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
          {resumeHeadline ? <Button variant="link" className="min-h-11 h-auto whitespace-normal px-0 text-left" onClick={() => setForm(f => ({ ...f, headline: resumeHeadline }))}>Use the headline from my resume</Button> : null}
        </div>
      </Card>

      <Card id="resume" title="Resume">
        {resume ? (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-sm text-ink"><FileText className="size-4 text-primary" />{resumeName(resume)} on file</p>
            {lastRead ? <p className="text-xs text-muted-foreground">Last read: {lastRead}</p> : null}
            {parsing ? (
              <p className="flex items-center gap-2 rounded-lg border border-border bg-background p-3 text-sm text-ink" role="status">
                <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
                Reading your resume… this can take up to 30 seconds.
              </p>
            ) : parseError || staleProcessing ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
                <p>{parseError ?? "We couldn't read your resume. Please try again in a minute."}</p>
                <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => void runParse()}>Try again</Button>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
              <ResumeUploadBox label="Replace" compact onUploaded={onResume} disabled={parsing} />
              <button type="button" className="min-h-11 text-xs font-medium text-primary hover:underline disabled:opacity-50" disabled={parsing} onClick={() => void runParse()}>
                Read my resume again
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">No resume yet. Add one so you can apply in one tap.</p>
            <ResumeUploadBox onUploaded={onResume} disabled={parsing} />
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">PDF or Word (.docx), up to 5 MB. Only employers you apply to can open it.</p>
      </Card>

      <div id="experience" className="scroll-mt-36"><ExperienceSkillsCard value={es} onChange={setEs} showParsedBanner={parsedBanner} /></div>

      <Card id="preferences" title="Job preferences">
        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Preferred categories</Label>
            <CategoryPicker value={undefined} onChange={(v) => { if (!prefCats.some((p) => p.category === v.category && p.sub === v.sub)) setPreferredCategories([...prefCats, v]); }} />
            <div className="flex flex-wrap gap-2">
              {prefCats.map((p) => (
                <button key={p.category + (p.sub ?? "")} type="button" onClick={() => setPreferredCategories(prefCats.filter((x) => x !== p))} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 min-h-11 px-3 py-1 text-xs font-medium text-ink hover:border-primary">
                  {categoryLabel(p.category, p.sub)}<span aria-label="Remove">×</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">We use these as one signal when matching you to jobs.</p>
          </div>

        </div>
      </Card>

      <Card title="Alert channels"><p className="text-sm text-muted-foreground">Email alerts are managed in Job alerts.{SHOW_UPCOMING ? " WhatsApp alerts coming soon." : ""}</p></Card>

      <Card id="privacy" title="Privacy">
        <div className="flex items-start gap-3">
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
      </Card>

      </div></div>
      {changed ? <div className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 border border-border bg-surface p-3 shadow-sm lg:bottom-4"><p className="text-sm text-muted-foreground">Unsaved changes</p><Button className="min-h-11" loading={saving} loadingText="Saving…" onClick={() => void save()}>Save changes</Button></div> : null}
    </PageContainer>
  );
}


function Card({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-36 border-t border-border py-5">
      <h2 className="mb-4 text-base font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
