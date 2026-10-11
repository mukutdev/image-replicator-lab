import { useRef, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, Eye, EyeOff, Lock, MapPin, Check, Download, FileText, Loader2, Plus, Sparkles, Trash2, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { ChoiceChip, PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { Switch } from "@/components/ui/switch";
import { setShareContact, useShareContact } from "@/lib/candidate-privacy";

export const Route = createFileRoute("/candidate/resume")({
  head: () => pageHead("Resume", "Upload your resume or build one step by step with AI help."),
  component: ResumePage,
});

function ResumePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader title="Resume" description="Employers see this when you apply. Keep it current for better matches." />
      <VisibilityCard />
      <Tabs defaultValue="upload">
        <TabsList className="h-11">
          <TabsTrigger value="upload" className="px-4 py-2"><UploadCloud className="mr-2 size-4" />Upload resume</TabsTrigger>
          <TabsTrigger value="builder" className="px-4 py-2"><Sparkles className="mr-2 size-4" />AI Resume Builder</TabsTrigger>
        </TabsList>
        <TabsContent value="upload" className="mt-6"><UploadTab /></TabsContent>
        <TabsContent value="builder" className="mt-6"><BuilderTab /></TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------------- Profile visibility ---------------- */

const visibilityOptions = [
  { value: "visible", icon: Eye, label: "Visible to employers", text: "Employers on JobsAnytime can find your profile in search and AI matches. Your phone and email stay hidden until you reply to a message." },
  { value: "applied", icon: Briefcase, label: "Only jobs I apply to", text: "Only employers you apply to can see your profile." },
  { value: "hidden", icon: EyeOff, label: "Hidden", text: "No employer can find you. You can still apply to jobs." },
] as const;

function VisibilityCard() {
  const [value, setValue] = useState<string>("visible");
  const share = useShareContact();
  return (
    <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">Profile visibility</h2>
          <p className="text-sm text-muted-foreground">Choose who can see your profile.</p>
          <RadioGroup value={value} onValueChange={setValue} className="mt-4 gap-3">
            {visibilityOptions.map((o) => (
              <Label key={o.value} htmlFor={`vis-${o.value}`} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-4 font-normal", value === o.value ? "border-primary bg-primary/5" : "border-border")}>
                <RadioGroupItem id={`vis-${o.value}`} value={o.value} className="mt-0.5" />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-semibold text-ink"><o.icon className="size-4 text-muted-foreground" />{o.label}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{o.text}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
          <div className="mt-4 flex items-start justify-between gap-4 rounded-lg border border-border p-4">
            <Label htmlFor="share-contact" className="min-w-0 cursor-pointer font-normal">
              <span className="block text-sm font-semibold text-ink">Allow employers to see my phone and email</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{share ? "Employers can see your phone and email once you reply to them." : "Employers can only message you through JobsAnytime."}</span>
            </Label>
            <Switch id="share-contact" checked={share} onCheckedChange={setShareContact} />
          </div>
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">This is how employers see you</p>
          {value === "hidden" ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              <EyeOff className="mx-auto mb-2 size-5" />Employers can't find you in search or matches.
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-background p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-ink-foreground">MR</span>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">Mukut R.</p>
                  <p className="truncate text-sm text-muted-foreground">Store Supervisor · <span className="nums">6</span> yrs</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3.5" />Lakewood, NJ · Available in 2 weeks</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {["Retail sales", "Team leadership", "Inventory"].map((k) => <span key={k} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-ink">{k}</span>)}
              </div>
              <div className="mt-3 space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
                {share ? <p className="flex items-center gap-1.5"><Lock className="size-3.5" />Full name, phone and email hidden</p> : <><p className="flex items-center gap-1.5"><Lock className="size-3.5" />Full name hidden</p><p className="flex items-center gap-1.5"><Lock className="size-3.5" />Contact through JobsAnytime messages</p></>}
                <p className="flex items-center gap-1.5"><Lock className="size-3.5" />Resume download hidden</p>
              </div>
              {value === "applied" ? <p className="mt-3 text-xs text-muted-foreground">Shown only to employers you've applied to.</p> : null}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Upload tab ---------------- */

const initialExtracted = {
  experience: [
    { role: "Store Supervisor", company: "Lakewood Home Goods", years: "2021 – Present" },
    { role: "Sales Associate", company: "Brick Township Outlet", years: "2018 – 2021" },
  ],
  skills: ["Retail sales", "Team leadership", "Inventory", "POS systems", "Customer service", "Excel"],
  education: [{ school: "Ocean County College", degree: "A.A. Business Administration", years: "2016 – 2018" }],
};

function UploadTab() {
  const [file, setFile] = useState<string | null>("Mukut_Resume_2026.pdf");
  const [dragging, setDragging] = useState(false);
  const [data, setData] = useState(initialExtracted);
  const [newSkill, setNewSkill] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const accept = (f: File | undefined) => {
    if (!f) return;
    setFile(f.name);
    toast.success("Resume uploaded. We pulled out your details below.");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <div className="space-y-4">
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); accept(e.dataTransfer.files[0]); }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-surface px-6 py-10 text-center transition-colors",
            dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50",
          )}
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary"><UploadCloud className="size-6" /></span>
          <p className="mt-4 font-semibold text-ink">Drag and drop your resume</p>
          <p className="mt-1 text-sm text-muted-foreground">or click to browse · PDF or DOCX, up to 5 MB</p>
          <input ref={inputRef} type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => accept(e.target.files?.[0])} />
        </div>
        {file ? (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4">
            <FileText className="size-5 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{file}</p>
              <p className="text-xs text-muted-foreground">Read by AI · details extracted</p>
            </div>
            <button type="button" aria-label="Remove file" onClick={() => setFile(null)} className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-ink"><X className="size-4" /></button>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border border-border bg-surface">
        <div className="flex items-center gap-2 border-b border-border px-5 py-4">
          <Sparkles className="size-4 text-primary" />
          <h2 className="text-base font-semibold text-ink">What we found in your resume</h2>
          <span className="ml-auto text-xs text-muted-foreground">Edit anything that looks off</span>
        </div>
        <div className="space-y-6 p-5">
          <FieldGroup title="Experience">
            {data.experience.map((x, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-3">
                {(["role", "company", "years"] as const).map((k) => (
                  <Input key={k} aria-label={k} value={x[k]} onChange={(e) => setData((d) => ({ ...d, experience: d.experience.map((y, j) => (j === i ? { ...y, [k]: e.target.value } : y)) }))} />
                ))}
              </div>
            ))}
          </FieldGroup>
          <FieldGroup title="Skills">
            <div className="flex flex-wrap gap-2">
              {data.skills.map((s) => (
                <span key={s} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-sm text-ink">
                  {s}
                  <button type="button" aria-label={`Remove ${s}`} onClick={() => setData((d) => ({ ...d, skills: d.skills.filter((x) => x !== s) }))}><X className="size-3.5 text-muted-foreground hover:text-ink" /></button>
                </span>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const v = newSkill.trim().slice(0, 40);
                if (v && !data.skills.includes(v)) setData((d) => ({ ...d, skills: [...d.skills, v] }));
                setNewSkill("");
              }}
            >
              <Input placeholder="Add a skill" value={newSkill} maxLength={40} onChange={(e) => setNewSkill(e.target.value)} className="max-w-xs" />
              <Button type="submit" variant="outline"><Plus className="size-4" />Add</Button>
            </form>
          </FieldGroup>
          <FieldGroup title="Education">
            {data.education.map((x, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-3">
                {(["school", "degree", "years"] as const).map((k) => (
                  <Input key={k} aria-label={k} value={x[k]} onChange={(e) => setData((d) => ({ ...d, education: d.education.map((y, j) => (j === i ? { ...y, [k]: e.target.value } : y)) }))} />
                ))}
              </div>
            ))}
          </FieldGroup>
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-5">
            <Button variant="outline" onClick={() => toast.success("AI polished your job titles and skills")}><Sparkles className="size-4 text-primary" />Improve with AI</Button>
            <Button onClick={() => toast.success("Resume details saved")}>Save details</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

/* ---------------- Builder tab ---------------- */

const steps = ["Personal info", "Experience", "Education", "Skills", "Summary"] as const;

interface ResumeDraft {
  name: string; email: string; phone: string; city: string;
  jobs: { role: string; company: string; years: string; details: string }[];
  school: string; degree: string; eduYears: string;
  skills: string[];
  summary: string;
}

const draftInit: ResumeDraft = {
  name: "Mukut", email: "mukut@example.com", phone: "+1 (732) 555-0142", city: "Lakewood, NJ",
  jobs: [{ role: "Store Supervisor", company: "Lakewood Home Goods", years: "2021 – Present", details: "Ran the floor and helped customers. Did inventory." }],
  school: "Ocean County College", degree: "A.A. Business Administration", eduYears: "2016 – 2018",
  skills: ["Retail sales", "Team leadership", "Inventory"],
  summary: "Retail worker looking for a new job.",
};

const improved: Record<string, string> = {
  details: "Led a team of 6 associates across a 12,000 sq ft store, lifting weekly sales 18% through better floor coverage. Owned monthly inventory counts with 99% accuracy.",
  summary: "Retail supervisor with 7+ years of experience leading teams, driving sales and keeping inventory accurate. Known for calm, customer-first service and training new staff quickly. Looking for an operations or store management role in Jewish communities nationwide.",
};

const skillIdeas = ["Retail sales", "Team leadership", "Inventory", "Scheduling", "Cash handling", "Merchandising", "POS systems", "Excel", "Customer service", "Training"];

function BuilderTab() {
  const [step, setStep] = useState(0);
  const [d, setD] = useState(draftInit);
  const [template, setTemplate] = useState<"classic" | "modern">("modern");
  const set = <K extends keyof ResumeDraft>(k: K, v: ResumeDraft[K]) => setD((p) => ({ ...p, [k]: v }));

  return (
    <div className="grid gap-6 2xl:grid-cols-[1fr_420px]">
      <div className="min-w-0 rounded-xl border border-border bg-surface">
        {/* Stepper */}
        <ol className="flex gap-1 overflow-x-auto border-b border-border p-3">
          {steps.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => setStep(i)}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium",
                  i === step ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-ink",
                )}
              >
                <span className={cn("nums flex size-6 items-center justify-center rounded-full text-xs", i < step ? "bg-primary text-primary-foreground" : i === step ? "border-2 border-primary" : "border border-border")}>
                  {i < step ? <Check className="size-3.5" /> : i + 1}
                </span>
                {s}
              </button>
            </li>
          ))}
        </ol>

        <div className="space-y-4 p-5">
          {step === 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name"><Input value={d.name} maxLength={80} onChange={(e) => set("name", e.target.value)} /></Field>
              <Field label="Email"><Input type="email" value={d.email} maxLength={120} onChange={(e) => set("email", e.target.value)} /></Field>
              <Field label="Phone"><Input value={d.phone} maxLength={30} onChange={(e) => set("phone", e.target.value)} /></Field>
              <Field label="City"><Input value={d.city} maxLength={60} onChange={(e) => set("city", e.target.value)} /></Field>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-5">
              {d.jobs.map((j, i) => {
                const upd = (patch: Partial<typeof j>) => set("jobs", d.jobs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
                return (
                  <div key={i} className="space-y-3 rounded-lg border border-border p-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field label="Job title"><Input value={j.role} onChange={(e) => upd({ role: e.target.value })} /></Field>
                      <Field label="Company"><Input value={j.company} onChange={(e) => upd({ company: e.target.value })} /></Field>
                      <Field label="Dates"><Input value={j.years} onChange={(e) => upd({ years: e.target.value })} /></Field>
                    </div>
                    <AiTextarea label="What did you do?" value={j.details} onChange={(v) => upd({ details: v })} improvedText={improved["details"] ?? ""} />
                    {d.jobs.length > 1 ? (
                      <Button variant="ghost" size="sm" onClick={() => set("jobs", d.jobs.filter((_, k) => k !== i))}><Trash2 className="size-4" />Remove</Button>
                    ) : null}
                  </div>
                );
              })}
              <Button variant="outline" onClick={() => set("jobs", [...d.jobs, { role: "", company: "", years: "", details: "" }])}><Plus className="size-4" />Add another job</Button>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="School"><Input value={d.school} onChange={(e) => set("school", e.target.value)} /></Field>
              <Field label="Degree or certificate"><Input value={d.degree} onChange={(e) => set("degree", e.target.value)} /></Field>
              <Field label="Dates"><Input value={d.eduYears} onChange={(e) => set("eduYears", e.target.value)} /></Field>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Pick the skills that describe you best.</p>
              <div className="flex flex-wrap gap-2">
                {skillIdeas.map((s) => (
                  <ChoiceChip key={s} label={s} selected={d.skills.includes(s)} onToggle={() => set("skills", d.skills.includes(s) ? d.skills.filter((x) => x !== s) : [...d.skills, s])} />
                ))}
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <AiTextarea label="Professional summary" value={d.summary} onChange={(v) => set("summary", v)} improvedText={improved["summary"] ?? ""} rows={6} />
          ) : null}

          <div className="flex items-center justify-between border-t border-border pt-4">
            <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</Button>
            {step < steps.length - 1 ? (
              <Button onClick={() => setStep((s) => s + 1)}>Next: {steps[step + 1]}</Button>
            ) : (
              <Button variant="outline" onClick={() => toast.success("Resume saved to your profile")}>Save resume</Button>
            )}
          </div>
        </div>
      </div>

      {/* Preview */}
      <div className="space-y-3 min-w-0 2xl:sticky 2xl:top-24 2xl:self-start">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Template</span>
          {(["modern", "classic"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTemplate(t)} className={cn("rounded-lg border px-3 py-1.5 text-sm font-medium capitalize", template === t ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface text-foreground")}>{t}</button>
          ))}
          <Button className="ml-auto" size="sm" onClick={() => toast("PDF download arrives in a later step")}><Download className="size-4" />Download PDF</Button>
        </div>
        <ResumePreview d={d} template={template} />
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-sm text-ink">{label}</Label>{children}</div>;
}

function AiTextarea({ label, value, onChange, improvedText, rows = 4 }: { label: string; value: string; onChange: (v: string) => void; improvedText: string; rows?: number }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-sm text-ink">{label}</Label>
        <Button
          type="button" variant="ghost" size="sm" disabled={busy} className="text-primary hover:text-primary"
          onClick={() => { setBusy(true); setTimeout(() => { onChange(improvedText); setBusy(false); }, 900); }}
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          Improve with AI
        </Button>
      </div>
      <Textarea rows={rows} value={value} maxLength={1000} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function ResumePreview({ d, template }: { d: ResumeDraft; template: "classic" | "modern" }) {
  const modern = template === "modern";
  return (
    <div className="mx-auto aspect-[1/1.3] w-full max-w-[520px] overflow-hidden rounded-xl border border-border bg-surface p-6 text-[11px] leading-relaxed text-foreground shadow-sm">
      <div className={cn(modern ? "-m-6 mb-5 bg-ink p-6 text-ink-foreground" : "mb-4 border-b-2 border-ink pb-3 text-center")}>
        <p className={cn("text-xl font-bold", !modern && "font-serif text-ink")}>{d.name || "Your name"}</p>
        <p className={cn("mt-1", modern ? "opacity-75" : "text-muted-foreground")}>{[d.email, d.phone, d.city].filter(Boolean).join("  ·  ")}</p>
      </div>
      <PreviewSection title="Summary" modern={modern}><p>{d.summary}</p></PreviewSection>
      <PreviewSection title="Experience" modern={modern}>
        {d.jobs.map((j, i) => (
          <div key={i} className="mb-2">
            <p className="font-semibold text-ink">{j.role}{j.company ? `, ${j.company}` : ""} <span className="font-normal text-muted-foreground">· {j.years}</span></p>
            <p>{j.details}</p>
          </div>
        ))}
      </PreviewSection>
      <PreviewSection title="Education" modern={modern}>
        <p><span className="font-semibold text-ink">{d.degree}</span>, {d.school} <span className="text-muted-foreground">· {d.eduYears}</span></p>
      </PreviewSection>
      <PreviewSection title="Skills" modern={modern}><p>{d.skills.join(" · ")}</p></PreviewSection>
    </div>
  );
}

function PreviewSection({ title, modern, children }: { title: string; modern: boolean; children: ReactNode }) {
  return (
    <div className="mb-4">
      <p className={cn("mb-1 text-[10px] font-bold uppercase tracking-widest", modern ? "text-primary" : "border-b border-border pb-0.5 text-ink")}>{title}</p>
      {children}
    </div>
  );
}
