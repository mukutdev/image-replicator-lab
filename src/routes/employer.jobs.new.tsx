import { useState, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Briefcase, Check, Clock, DollarSign, Loader2, MapPin, Rocket, Sparkles, Star } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { currentEmployer, jobCategories } from "@/mocks";
import { ADDONS } from "@/lib/plans-config";
import { PostingCheckout } from "@/components/employer/PostingCheckout";
import { LocationField } from "@/components/employer/LocationField";

export const Route = createFileRoute("/employer/jobs/new")({
  head: () => pageHead("Post a new job", "Describe the role in your own words and let AI write the job post."),
  component: NewJob,
});

interface Draft {
  title: string; category: string; location: string; min: string; max: string;
  job_type: string; work_mode: string; description: string;
  responsibilities: string; requirements: string; benefits: string;
}

const sample: Draft = {
  title: "Showroom Sales Associate",
  category: jobCategories[0] ?? "Retail",
  location: "Lakewood, NJ",
  min: "48000", max: "60000",
  job_type: "Full-time", work_mode: "On-site",
  description: "Join our family-owned furniture showroom and help local families find the right pieces for their homes. You'll greet visitors, guide them through our collections and close sales with a friendly, no-pressure approach.",
  responsibilities: "Greet and assist showroom visitors\nExplain product features, fabrics and delivery options\nWrite up orders and process payments\nFollow up with customers after delivery",
  requirements: "1+ year of retail or sales experience\nComfortable on your feet for a full shift\nAvailable Sundays\nFriendly, clear communicator",
  benefits: "Commission on every sale\nPaid time off\nStaff discount on furniture\nClosed on Shabbos and Yom Tov",
};

const steps = ["Describe", "Review details", "Preview", "Choose plan"];

function NewJob() {
  const [step, setStep] = useState(0);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [d, setD] = useState<Draft>(sample);
  const [boost, setBoost] = useState(false);
  const navigate = useNavigate();

  const generate = () => {
    setLoading(true);
    setTimeout(() => { setLoading(false); setStep(1); }, 1800);
  };
  const set = (k: keyof Draft) => (v: string) => setD({ ...d, [k]: v });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/employer/jobs" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />Your jobs</Link>
      <PageHeader title="AI Job Post Creator" description="Tell us about the role. We'll turn it into a complete, polished job post." />

      <ol className="flex items-center gap-2">
        {steps.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span className={cn("nums flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold", i < step ? "bg-primary text-primary-foreground" : i === step ? "border-2 border-primary text-primary" : "border border-border text-muted-foreground")}>
              {i < step ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={cn("hidden text-sm sm:inline", i === step ? "font-semibold text-ink" : "text-muted-foreground")}>{s}</span>
            {i < steps.length - 1 ? <span className="h-px flex-1 bg-border" /> : null}
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
          {loading ? (
            <div className="flex flex-col items-center py-16 text-center" aria-live="polite">
              <div className="relative flex size-16 items-center justify-center rounded-full bg-primary/10">
                <Sparkles className="size-7 animate-pulse text-primary" />
                <Loader2 className="absolute size-16 animate-spin text-primary/30" />
              </div>
              <p className="mt-5 font-semibold text-ink">Writing your job post…</p>
              <p className="mt-1 text-sm text-muted-foreground">Picking a title, salary range and the skills candidates need.</p>
              <div className="mt-6 w-full max-w-sm space-y-2">
                {[80, 100, 65].map((w) => <div key={w} className="h-3 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />)}
              </div>
            </div>
          ) : (
            <>
              <Label htmlFor="describe" className="text-base font-semibold text-ink">Describe the job in your own words</Label>
              <p className="mt-1 text-sm text-muted-foreground">What will they do, where, what hours, and roughly what it pays. Messy notes are fine.</p>
              <Textarea id="describe" rows={8} maxLength={3000} value={prompt} onChange={(e) => setPrompt(e.target.value)} className="mt-4 text-base"
                placeholder="e.g. Need a friendly salesperson for our Lakewood furniture showroom, full time, Sundays required, around $50–60k plus commission…" />
              <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button type="button" className="text-sm text-primary hover:underline" onClick={() => setPrompt("Need a friendly salesperson for our Lakewood furniture showroom, full time, Sundays required, around $50-60k plus commission. Closed Shabbos.")}>Use an example</button>
                <Button size="lg" onClick={generate} disabled={prompt.trim().length < 10}><Sparkles className="size-4" />Generate with AI</Button>
              </div>
            </>
          )}
        </section>
      ) : null}

      {step === 1 ? (
        <section className="space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6">
          <p className="flex items-center gap-2 rounded-lg bg-primary/5 px-3 py-2 text-sm text-ink"><Sparkles className="size-4 text-primary" />Generated from your description. Edit anything below.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Job title" className="sm:col-span-2"><Input value={d.title} maxLength={120} onChange={(e) => set("title")(e.target.value)} /></Field>
            <Field label="Category"><Pick value={d.category} options={jobCategories} onChange={set("category")} /></Field>
            <LocationField value={d.location} onChange={set("location")} />
            <Field label="Salary min ($/yr)"><Input inputMode="numeric" className="nums" value={d.min} onChange={(e) => set("min")(e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label="Salary max ($/yr)"><Input inputMode="numeric" className="nums" value={d.max} onChange={(e) => set("max")(e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label="Job type"><Pick value={d.job_type} options={["Full-time", "Part-time", "Contract", "Temporary"]} onChange={set("job_type")} /></Field>
            <Field label="Work mode"><Pick value={d.work_mode} options={["On-site", "Hybrid", "Remote"]} onChange={set("work_mode")} /></Field>
          </div>
          <Field label="Description"><Textarea rows={4} maxLength={3000} value={d.description} onChange={(e) => set("description")(e.target.value)} /></Field>
          <Field label="Responsibilities (one per line)"><Textarea rows={4} value={d.responsibilities} onChange={(e) => set("responsibilities")(e.target.value)} /></Field>
          <Field label="Requirements (one per line)"><Textarea rows={4} value={d.requirements} onChange={(e) => set("requirements")(e.target.value)} /></Field>
          <Field label="Benefits (one per line)"><Textarea rows={4} value={d.benefits} onChange={(e) => set("benefits")(e.target.value)} /></Field>
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(0)}>Back</Button>
            <Button onClick={() => setStep(2)}>Preview job</Button>
          </div>
        </section>
      ) : null}

      {step === 2 ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <article className="rounded-xl border border-border bg-surface p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Public preview</p>
            <p className="mt-4 text-sm font-medium text-muted-foreground">{currentEmployer.company_name}</p>
            <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-bold text-ink">
              {d.title}
              {boost ? <span className="inline-flex items-center gap-1 rounded-full bg-featured/15 px-2 py-0.5 text-xs font-semibold text-ink"><Star className="size-3 fill-featured text-featured" />Featured</span> : null}
            </h2>
            <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><MapPin className="size-4" />{d.location}</span>
              <span className="nums flex items-center gap-1"><DollarSign className="size-4" />${Math.round(+d.min / 1000)}K – ${Math.round(+d.max / 1000)}K</span>
              <span className="flex items-center gap-1"><Briefcase className="size-4" />{d.job_type} · {d.work_mode}</span>
              <span className="flex items-center gap-1"><Clock className="size-4" />Just now</span>
            </dl>
            <div className="mt-6 space-y-6 border-t border-border pt-6">
              <Block title="About the role"><p className="text-sm text-foreground">{d.description}</p></Block>
              <Block title="Responsibilities"><Bullets text={d.responsibilities} /></Block>
              <Block title="Requirements"><Bullets text={d.requirements} /></Block>
              <Block title="Benefits"><Bullets text={d.benefits} /></Block>
            </div>
          </article>
          <aside className="space-y-4">
            <div className={cn("rounded-xl border p-5", boost ? "border-featured bg-featured/10" : "border-border bg-surface")}>
              <Rocket className="size-6 text-featured" />
              <h3 className="mt-3 font-semibold text-ink">Boost this job</h3>
              <p className="mt-1 text-sm text-muted-foreground">Featured at the top of search and sent to Strong matches on WhatsApp. Up to 3× more applicants.</p>
              <p className="nums mt-3 text-lg font-bold text-ink">${ADDONS.featuredJob.price} <span className="text-sm font-normal text-muted-foreground">/ {ADDONS.featuredJob.days} days</span></p>
              <Button variant="outline" className="mt-3 w-full" onClick={() => setBoost(!boost)}>{boost ? <><Check className="size-4" />Boost added</> : "Add boost"}</Button>
            </div>
            <Button size="lg" className="w-full" onClick={() => setStep(3)}>Continue to publish</Button>
            <Button variant="ghost" className="w-full" onClick={() => setStep(1)}>Back to edit</Button>
          </aside>
        </div>
      ) : null}

      {step === 3 ? (
        <PostingCheckout
          boostPrice={boost ? ADDONS.featuredJob.price : null}
          onBack={() => setStep(2)}
          onPay={(plan) => { toast.success(plan === "recurring" ? "Job published on the Recurring Plan" : "Job published for 30 days"); void navigate({ to: "/employer/jobs" }); }}
        />
      ) : null}
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string | undefined }) {
  return <div className={cn("space-y-1.5", className)}><Label className="text-sm font-medium text-ink">{label}</Label>{children}</div>;
}
function Pick({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full"><SelectValue>{value}</SelectValue></SelectTrigger>
      <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
    </Select>
  );
}
function Block({ title, children }: { title: string; children: ReactNode }) {
  return <section><h3 className="mb-2 font-semibold text-ink">{title}</h3>{children}</section>;
}
function Bullets({ text }: { text: string }) {
  return (
    <ul className="space-y-2">
      {text.split("\n").filter((l) => l.trim()).map((l, i) => (
        <li key={i} className="flex gap-2 text-sm text-foreground"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />{l}</li>
      ))}
    </ul>
  );
}
