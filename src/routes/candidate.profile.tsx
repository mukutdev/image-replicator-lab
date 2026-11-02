import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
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
import { ResumeUploadBox } from "@/components/jobsanytime/ResumeUploadBox";
import { getMyCandidateProfile, getMyProfile, updateMyProfile, upsertMyCandidateProfile } from "@/lib/db/profiles";
import { friendlyError } from "@/lib/db/errors";
import { findMarket } from "@/mocks/markets";
import type { CategoryValue } from "@/components/jobsanytime/CategoryPicker";
import { CategoryPicker } from "@/components/jobsanytime";
import { categoryLabel } from "@/config/categories";


export const Route = createFileRoute("/candidate/profile")({
  head: () => pageHead("Your profile", "Personal details, work preferences and privacy settings."),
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

function ProfilePage() {
  const { session } = Route.useRouteContext();
  const q = useQuery({ queryKey: [...profileKey, session.userId], queryFn: async () => { const [p, c] = await Promise.all([getMyProfile(), getMyCandidateProfile()]); return { p, c }; } });
  if (q.isLoading) return <div className="mx-auto max-w-3xl space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}</div>;
  if (q.isError) return <p role="alert" className="mx-auto max-w-3xl rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(q.error)}</p>;
  if (!q.data) return null;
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

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [prefCats, setPreferredCategories] = useState<CategoryValue[]>((c?.preferred_categories ?? []).map(toPref));
  const [visible, setVisible] = useState(!!c?.visible_to_employers);

  const onResume = async (path: string) => {
    await upsertMyCandidateProfile({ resume_path: path });
    setResume(path);
    toast.success("Resume uploaded");
    void qc.invalidateQueries({ queryKey: ["candidate"] });
  };

  const save = async () => {
    const r = schema.safeParse(form);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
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
      });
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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Your profile" description="The better we know you, the better your matches." />

      <Card title="Personal details">
        <div className="grid gap-4 sm:grid-cols-2">
          {f("name", "Full name")}
          <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" value={form.email} disabled /><p className="text-xs text-muted-foreground">Your sign-in email.</p></div>
          {f("phone", "Phone", "tel")}
          {f("city", "City")}
        </div>
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="headline">Headline</Label>
          <Textarea id="headline" rows={2} maxLength={160} value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
        </div>
      </Card>

      <Card title="Resume">
        {resume ? (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-sm text-ink"><FileText className="size-4 text-primary" />{resumeName(resume)} on file</p>
            <ResumeUploadBox label="Replace" compact onUploaded={onResume} />
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">No resume yet. Add one so you can apply in one tap.</p>
            <ResumeUploadBox onUploaded={onResume} />
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">PDF or Word (.docx), up to 5 MB. Only employers you apply to can open it.</p>
      </Card>

      <Card title="Work preferences">
        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Preferred categories</Label>
            <CategoryPicker value={undefined} onChange={(v) => { if (!prefCats.some((p) => p.category === v.category && p.sub === v.sub)) setPreferredCategories([...prefCats, v]); }} />
            <div className="flex flex-wrap gap-2">
              {prefCats.map((p) => (
                <button key={p.category + (p.sub ?? "")} type="button" onClick={() => setPreferredCategories(prefCats.filter((x) => x !== p))} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs font-medium text-ink hover:border-primary">
                  {categoryLabel(p.category, p.sub)}<span aria-label="Remove">×</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">We use these as one signal when matching you to jobs.</p>
          </div>

        </div>
      </Card>

      <Card title="Alert channels"><p className="text-sm text-muted-foreground">Email alerts are managed in Job alerts. WhatsApp alerts coming soon.</p></Card>

      <Card title="Privacy">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-ink">{visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</span>
          <div className="flex-1">
            <Label htmlFor="visible" className="text-sm font-semibold text-ink">Let employers find my profile</Label>
            <p className="text-sm text-muted-foreground">{visible ? "Verified employers can see your profile and invite you to apply." : "Only employers you apply to can see your profile."}</p>
          </div>
          <Switch id="visible" checked={visible} onCheckedChange={setVisible} />
        </div>
        <div className="mt-4 flex items-start gap-3 border-t border-border pt-4">
          <div className="flex-1">
            <Label htmlFor="share" className="text-sm font-semibold text-ink">Allow employers to see my phone and email</Label>
            <p className="text-sm text-muted-foreground">{share ? "Employers you apply to can see your phone and email." : "Employers can only reach you through JobsAnytime."}</p>
          </div>
          <Switch id="share" checked={share} onCheckedChange={setShare} />
        </div>
      </Card>

      <div className="flex justify-end"><Button size="lg" loading={saving} loadingText="Saving…" onClick={() => void save()}>Save profile</Button></div>
    </div>
  );
}


function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="mb-4 text-base font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
