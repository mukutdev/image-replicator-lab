import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, Globe, MapPin, Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { pageHead } from "@/lib/seo";
import { employerCompany, employerJobs } from "@/mocks";

export const Route = createFileRoute("/employer/company")({
  head: () => pageHead("Company profile", "Edit how your company appears to job seekers."),
  component: CompanyPage,
});

function CompanyPage() {
  const [c, setC] = useState(employerCompany);
  const [logo, setLogo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof c) => (e: { target: { value: string } }) => setC({ ...c, [k]: e.target.value });
  const openJobs = employerJobs.filter((j) => j.status === "active");

  const logoEl = logo ? (
    <img src={logo} alt="Company logo" className="size-full object-cover" />
  ) : (
    <span className="text-lg font-bold text-primary-foreground">{c.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader title="Company profile" description="This is what candidates see on your public company page." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <form className="space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); setSaving(true); window.setTimeout(() => { setSaving(false); toast.success("Company profile saved"); }, 450); }}>
          <div className="flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary">{logoEl}</div>
            <div>
              <Label htmlFor="logo" className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-ink hover:bg-muted">
                <Upload className="size-4" />Upload logo
              </Label>
              <input id="logo" type="file" accept="image/png,image/jpeg,image/svg+xml" className="sr-only"
                onChange={(e) => { const f = e.target.files?.[0]; if (f && f.size < 2_000_000) setLogo(URL.createObjectURL(f)); else if (f) toast.error("Logo must be under 2 MB"); }} />
              <p className="mt-1 text-xs text-muted-foreground">PNG, JPG or SVG, up to 2 MB</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Company name" className="sm:col-span-2"><Input value={c.name} maxLength={100} onChange={set("name")} /></F>
            <F label="Tagline" className="sm:col-span-2"><Input value={c.tagline} maxLength={120} onChange={set("tagline")} /></F>
            <F label="Industry"><Input value={c.industry} maxLength={80} onChange={set("industry")} /></F>
            <F label="Company size"><Input value={c.size} maxLength={40} onChange={set("size")} /></F>
            <F label="Location"><Input value={c.location} maxLength={80} onChange={set("location")} /></F>
            <F label="Website"><Input value={c.website} maxLength={120} onChange={set("website")} /></F>
          </div>
          <F label="About"><Textarea rows={6} maxLength={2000} value={c.about} onChange={set("about")} /></F>
          <div className="flex justify-end"><Button type="submit" loading={saving} loadingText="Saving…">Save changes</Button></div>
        </form>

        <aside className="h-fit overflow-hidden rounded-xl border border-border bg-surface lg:sticky lg:top-24">
          <p className="border-b border-border px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Public preview</p>
          <div className="h-20 bg-hero" />
          <div className="-mt-8 px-5 pb-5">
            <div className="flex size-16 items-center justify-center overflow-hidden rounded-xl border-4 border-surface bg-primary">{logoEl}</div>
            <h3 className="mt-3 flex items-center gap-1.5 text-lg font-bold text-ink">{c.name || "Company name"}<BadgeCheck className="size-4 text-primary" /></h3>
            <p className="text-sm text-muted-foreground">{c.tagline}</p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><MapPin className="size-3.5" />{c.location}</span>
              <span className="flex items-center gap-1"><Users className="size-3.5" />{c.size}</span>
              <span className="flex items-center gap-1"><Globe className="size-3.5" />{c.website}</span>
            </div>
            <p className="mt-4 line-clamp-5 text-sm text-foreground">{c.about}</p>
            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Open jobs · <span className="nums">{openJobs.length}</span></p>
            <ul className="mt-2 space-y-2">
              {openJobs.map((j) => (
                <li key={j.id} className="rounded-lg border border-border px-3 py-2">
                  <p className="text-sm font-semibold text-ink">{j.title}</p>
                  <p className="text-xs text-muted-foreground">{j.location} · {j.job_type}</p>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function F({ label, children, className }: { label: string; children: ReactNode; className?: string | undefined }) {
  return <div className={className}><Label className="mb-1.5 block text-sm font-medium text-ink">{label}</Label>{children}</div>;
}
