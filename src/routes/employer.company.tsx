import { Children, cloneElement, isValidElement, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, MapPin, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { companySchema, updateCompany } from "@/lib/db/companies";
import { listCompanyJobs } from "@/lib/db/jobs";
import { friendlyError } from "@/lib/db/errors";
import { uploadLogo } from "@/lib/db/storage";
import { UploadProgress, type UploadState } from "@/components/ui/upload-progress";
import { setEmployerType } from "@/lib/employer-account";
import { EMPLOYMENT, labelOf } from "@/lib/employer-jobs";

export const Route = createFileRoute("/employer/company")({
  head: () => pageHead("Company", "Edit how your company appears to job seekers."),
  component: CompanyPage,
});

type Form = { name: string; account_type: "company" | "agency"; city: string; state: string; website: string; about: string };

function CompanyPage() {
  const { company, session } = Route.useRouteContext();
  const router = useRouter();
  const qc = useQueryClient();
  const [c, setC] = useState<Form>({
    name: company.name, account_type: company.account_type, city: company.city ?? "", state: company.state ?? "",
    website: company.website ?? "", about: company.about ?? "",
  });
  const [logo, setLogo] = useState<string | null>(company.logo_url);
  const [logoUp, setLogoUp] = useState<{ name: string; pct: number; state: UploadState } | null>(null);
  const logoAbort = useRef<AbortController | null>(null);
  const [saving, setSaving] = useState(false);
  const [errs, setErrs] = useState<Partial<Record<keyof Form, string>>>({});
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setC({ ...c, [k]: e.target.value });
  const jobs = useQuery({ queryKey: ["employer", "jobs", "company", session.userId, company.id, 1], queryFn: () => listCompanyJobs(company.id, 1) });
  const openJobs = (jobs.data?.rows ?? []).filter((j) => j.status === "active");
  const uploading = logoUp?.state === "uploading" || logoUp?.state === "processing";

  const onLogo = async (file: File | undefined) => {
    if (!file || uploading) return;
    const controller = new AbortController();
    logoAbort.current = controller;
    setLogoUp({ name: file.name, pct: 0, state: "uploading" });
    try {
      const url = await uploadLogo(company.id, file, (pct) => setLogoUp((s) => (s ? { ...s, pct } : s)), controller.signal);
      setLogoUp((s) => (s ? { ...s, state: "processing" } : s));
      await updateCompany(company.id, { logo_url: url });
      setLogo(url);
      setLogoUp((s) => (s ? { ...s, state: "done" } : s));
      toast.success("Logo updated");
      await qc.invalidateQueries({ queryKey: ["employer"] });
      void router.invalidate();
    } catch (e) {
      setLogoUp(null);
      if (e instanceof Error && e.message === "Upload cancelled.") return;
      toast.error(e instanceof Error && e.name === "DbFriendlyError" ? e.message : friendlyError(e));
    } finally {
      logoAbort.current = null;
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const values = { ...c, website: c.website.trim() && !/^https?:\/\//i.test(c.website.trim()) ? `https://${c.website.trim()}` : c.website.trim(), state: c.state.trim().toUpperCase() };
    const r = companySchema.safeParse(values);
    const n: typeof errs = {};
    if (!r.success) for (const i of r.error.issues) {
      const k = i.path[0] as keyof Form;
      n[k] ??= k === "name" ? "Enter your company name (at least 2 characters)" : k === "website" ? "Enter a valid website, like example.com" : "Please check this field";
    }
    setErrs(n);
    if (Object.keys(n).length) return;
    setSaving(true);
    try {
      await updateCompany(company.id, { ...values, about: values.about || null, city: values.city || null, state: values.state || null });
      setEmployerType(values.account_type);
      toast.success("Company profile saved");
      await qc.invalidateQueries({ queryKey: ["employer"] });
      void router.invalidate();
    } catch (e2) {
      toast.error(friendlyError(e2));
    } finally {
      setSaving(false);
    }
  };

  const logoEl = logo ? (
    <img src={logo} alt="Company logo" loading="lazy" decoding="async" width={80} height={80} className="size-full object-contain p-1" />
  ) : (
    <span className="text-lg font-bold text-primary-foreground">{c.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
  );
  const err = (k: keyof Form) => (errs[k] ? <span role="alert" className="mt-1 block text-xs text-destructive">{errs[k]}</span> : null);
  const place = [c.city, c.state].filter(Boolean).join(", ");

  return (
    <PageContainer>
      <PageHeader title="Company" description="This is what candidates see on your public company page." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,760px)_minmax(340px,1fr)] xl:items-start">
        <form data-tour="company-details" noValidate className="space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6" onSubmit={(e) => void save(e)}>
          <div data-tour="company-logo" className="flex items-center gap-4">
            <div className={cn("flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl", logo ? "border border-border bg-white" : "bg-primary")}>{logoEl}</div>
            <div className="min-w-0 flex-1">
              <Label htmlFor="logo" className={cn("inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-ink hover:bg-muted", uploading && "pointer-events-none opacity-60")}>
                <Upload className="size-4" />{uploading ? "Uploading…" : "Upload logo"}
              </Label>
              <input id="logo" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading}
                onChange={(e) => { void onLogo(e.target.files?.[0]); e.target.value = ""; }} />
              <p className="mt-1 text-xs text-muted-foreground">PNG, JPG, WebP or SVG, up to 2 MB</p>
              {logoUp ? (
                <div className="mt-2 max-w-xs">
                  <UploadProgress fileName={logoUp.name} pct={logoUp.pct} state={logoUp.state}
                    onCancel={logoUp.state === "uploading" ? () => logoAbort.current?.abort() : undefined} />
                </div>
              ) : null}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Company name" className="sm:col-span-2"><Input value={c.name} maxLength={120} onChange={set("name")} />{err("name")}</F>
            <fieldset className="sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium text-ink">Account type</legend>
              <div className="flex gap-2">
                {(["company", "agency"] as const).map((t) => (
                  <button key={t} type="button" aria-pressed={c.account_type === t} onClick={() => setC({ ...c, account_type: t })}
                    className={cn("rounded-lg border px-3 py-2 text-sm", c.account_type === t ? "border-primary bg-primary/5 font-semibold text-ink" : "border-border text-muted-foreground")}>
                    {t === "company" ? "My own company" : "Recruiting agency"}
                  </button>
                ))}
              </div>
            </fieldset>
            <F label="City"><Input value={c.city} maxLength={80} onChange={set("city")} /></F>
            <F label="State"><Input value={c.state} maxLength={40} placeholder="NJ" onChange={set("state")} /></F>
            <F label="Website" className="sm:col-span-2"><Input value={c.website} maxLength={200} placeholder="example.com" onChange={set("website")} />{err("website")}</F>
          </div>
          <F label="About"><Textarea rows={6} maxLength={2000} value={c.about} onChange={set("about")} /></F>
          <div className="flex justify-end"><Button type="submit" loading={saving} loadingText="Saving…">Save changes</Button></div>
        </form>

        <aside data-tour="company-preview" className="h-fit overflow-hidden rounded-xl border border-border bg-surface lg:sticky lg:top-24">
          <p className="border-b border-border px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Public preview</p>
          <div className="h-20 bg-hero" />
          <div className="-mt-8 px-5 pb-5">
            <div className={cn("flex size-16 items-center justify-center overflow-hidden rounded-xl border-4 border-surface", logo ? "bg-white" : "bg-primary")}>{logoEl}</div>
            <h3 className="mt-3 text-lg font-bold text-ink">{c.name || "Company name"}</h3>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {place ? <span className="flex items-center gap-1"><MapPin className="size-3.5" />{place}</span> : null}
              {c.website ? <span className="flex items-center gap-1"><Globe className="size-3.5" />{c.website}</span> : null}
            </div>
            {c.about ? <p className="mt-4 line-clamp-5 whitespace-pre-line text-sm text-foreground">{c.about}</p> : null}
            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Open jobs · <span className="nums">{openJobs.length}</span></p>
            <ul className="mt-2 space-y-2">
              {openJobs.map((j) => (
                <li key={j.id} className="rounded-lg border border-border px-3 py-2">
                  <p className="text-sm font-semibold text-ink">{j.title}</p>
                  <p className="text-xs text-muted-foreground">{j.city}, {j.state} · {labelOf(EMPLOYMENT, j.employment_type)}</p>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </PageContainer>
  );
}

function F({ label, children, className }: { label: string; children: ReactNode; className?: string | undefined }) {
  const id = useId();
  let labelled = false;
  const content = Children.map(children, child => {
    if (labelled || !isValidElement(child)) return child;
    labelled = true;
    return cloneElement(child as ReactElement<{ id?: string }>, { id });
  });
  return <div className={className}><Label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">{label}</Label>{content}</div>;
}
