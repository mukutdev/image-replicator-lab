import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CategoryPicker } from "@/components/jobsanytime/CategoryPicker";
import { RichTextEditor } from "@/components/jobsanytime/RichTextEditor";
import { TrialBanner } from "@/components/employer/TrialBanner";
import { createJob, updateJob } from "@/lib/db/jobs";
import { sanitizeDescription } from "@/lib/rich-text";
import { BULK_MAX_CHARS, bulkJobSchema, hasTrialPay, splitJobs, submitTrialBatch, trialQuery, type BulkDraft } from "@/lib/recruiter-trial";
import { bulkJobIssues, saveBulkDrafts, type BulkField } from "@/lib/bulk-job-validation";

const recoveredSchema = z.object({ text: z.string().max(BULK_MAX_CHARS), jobs: z.array(bulkJobSchema.extend({ key: z.string(), id: z.string().optional(), result: z.string().optional(), sent: z.boolean().optional(), unsaved: z.boolean().optional(), check_type_arrangement: z.boolean().optional() })), at: z.number() });
const GUEST_KEY = "ja:draft:bulk:guest";
export function BulkJobPaste({ userId, companyId }: { userId?: string; companyId?: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const trial = useQuery({ ...trialQuery(userId ?? ""), enabled: !!userId });
  const [text, setText] = useState("");
  const [jobs, setJobs] = useState<BulkDraft[]>([]);
  const [busy, setBusy] = useState<"reading" | "saving" | "posting" | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const transferred = useRef(false);
  const key = userId ? `ja:draft:bulk:${userId}` : GUEST_KEY;
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key) ?? (userId ? sessionStorage.getItem(GUEST_KEY) : null);
      if (raw) {
        const saved = recoveredSchema.safeParse(JSON.parse(raw));
        if (saved.success && Date.now() - saved.data.at < 7 * 86_400_000) { setText(saved.data.text); setJobs(saved.data.jobs); }
        if (userId) transferred.current = true;
      }
    } catch { /* blocked storage must not prevent posting */ }
    setReady(true);
  }, [key, userId]);
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({ text, jobs, at: Date.now() }));
      if (userId && transferred.current) { sessionStorage.removeItem(GUEST_KEY); transferred.current = false; }
    } catch { /* keep in-memory editing available */ }
  }, [ready, key, text, jobs, userId]);
  const change = (jobKey: string, patch: Partial<BulkDraft>) => setJobs(previous => previous.map(job => job.key === jobKey ? { ...job, ...patch } : job));
  const read = async () => {
    if (busy) return;
    setBusy("reading"); setError("");
    try { setJobs(await splitJobs(text)); } catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(null); }
  };
  const save = async () => {
    if (busy) return;
    if (!userId || !companyId) { await navigate({ to: "/signup", search: { as: "recruiter", redirect: "/employer/recruiter/paste" } }); return; }
    setBusy("saving"); setError("");
    setChecked(new Set(jobs.map(job => job.key)));
    for (const job of jobs) { if (!job.sent && bulkJobIssues(job).length) change(job.key, { result: "" }); }
    await saveBulkDrafts(jobs, async (job) => {
        const values = { company_id: companyId, title: job.title, description: sanitizeDescription(job.description), category_slug: job.category_slug, subcategory_slug: job.subcategory_slug,
          employment_type: job.employment_type, work_arrangement: job.work_arrangement, city: job.city, state: job.state,
          salary_min: job.salary_min, salary_max: job.salary_max, salary_period: job.salary_min != null || job.salary_max != null ? job.salary_period ?? "year" : null,
          post_type: "trial" as const, hide_salary: false, ai_written: true, employer_label: job.company_name.trim() || null };
        if (job.id) { const { company_id: _companyId, ...updates } = values; await updateJob(job.id, updates); change(job.key, { unsaved: false, result: "Saved as draft" }); }
        else { const saved = await createJob(values, { asDraft: true }); if (!saved) throw new Error("This draft could not be saved."); change(job.key, { id: saved.id, unsaved: false, result: "Saved as draft" }); }
    }, (jobKey, message) => change(jobKey, { result: message }));
    setBusy(null); void qc.invalidateQueries({ queryKey: ["employer"] });
  };
  const post = async () => {
    if (busy) return;
    setBusy("posting");
    await submitTrialBatch(jobs, change);
    setBusy(null); void qc.invalidateQueries({ queryKey: ["employer"] });
  };
  const dirty = (jobKey: string, patch: Partial<BulkDraft>) => {
    change(jobKey, { ...patch, unsaved: true, result: "Save your changes before posting" });
  };
  return <div className="space-y-6">
    <header><h1 className="text-3xl font-bold text-ink">Paste your jobs</h1><p className="mt-2 text-muted-foreground">About 20 jobs at a time.</p></header>
    {userId ? <TrialBanner userId={userId} /> : null}
    {userId && trial.data && !trial.data.started ? <Button asChild variant="outline"><Link to="/recruiters" search={{ start: "1" }}>Start 14-Day Free Trial</Link></Button> : null}
    <div className="space-y-2"><Label htmlFor="bulk-text">Paste all your jobs here — lists, WhatsApp messages, notes, anything.</Label>
      <Textarea id="bulk-text" rows={10} maxLength={BULK_MAX_CHARS} value={text} onChange={event => setText(event.target.value)} disabled={!!busy} />
      <p className="text-right text-xs text-muted-foreground" aria-live="polite">{text.length.toLocaleString()} / {BULK_MAX_CHARS.toLocaleString()} characters</p>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex flex-wrap items-center gap-4"><Button disabled={!!busy || !text.trim() || jobs.some(job => !!job.id)} loading={busy === "reading"} loadingText="Reading your jobs…" onClick={() => void read()}>Create drafts</Button><Button asChild variant="link" className="h-auto whitespace-normal px-0"><Link to={userId ? "/employer/jobs/new" : "/post-a-job"}>Add one at a time instead</Link></Button></div>
      {busy === "reading" ? <p role="status" className="text-sm text-muted-foreground">Reading your jobs… This may take up to two minutes.</p> : null}
    </div>
    {jobs.map((job, index) => {
      const issues = checked.has(job.key) ? bulkJobIssues(job) : [];
      const invalid = (field: BulkField) => issues.some(issue => issue.fields.includes(field));
      const fieldProps = (field: BulkField) => ({ "aria-invalid": invalid(field), "aria-describedby": invalid(field) ? `${job.key}-errors` : undefined, className: invalid(field) ? "border-destructive" : undefined });
      return <article key={job.key} className="min-w-0 space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold text-ink">Job {index + 1}</h2><Button variant="link" disabled={!!busy} className="text-destructive" onClick={() => setJobs(previous => previous.filter(item => item.key !== job.key))}>Remove</Button></div>
      <fieldset disabled={!!busy || job.sent} className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 [&>div]:min-w-0">
        <div className="space-y-2"><Label htmlFor={`${job.key}-title`}>Job title</Label><Input {...fieldProps("title")} id={`${job.key}-title`} maxLength={120} value={job.title} onChange={e => dirty(job.key, { title: e.target.value })} /></div>
        <div className="space-y-2"><Label htmlFor={`${job.key}-company`}>Client / company label (optional)</Label><Input id={`${job.key}-company`} value={job.company_name} onChange={e => dirty(job.key, { company_name: e.target.value })} /></div>
        <div className={invalid("category_slug") ? "space-y-2 [&_button]:border-destructive" : "space-y-2"}><Label htmlFor={`${job.key}-category`}>Category / subcategory</Label><CategoryPicker id={`${job.key}-category`} value={{ category: job.category_slug, sub: job.subcategory_slug ?? undefined }} onChange={value => dirty(job.key, { category_slug: value.category, subcategory_slug: value.sub ?? null })} /></div>
        <Choice label="Job type" id={`${job.key}-type`} value={job.employment_type} choices={[["full_time", "Full-time"], ["part_time", "Part-time"], ["temporary", "Temporary"], ["contract", "Contract"], ["internship", "Internship"]]} onChange={value => dirty(job.key, { employment_type: z.enum(["full_time", "part_time", "temporary", "contract", "internship"]).parse(value) })} />
        <Choice label="Work arrangement" id={`${job.key}-mode`} value={job.work_arrangement} choices={[["on_site", "On-site"], ["hybrid", "Hybrid"], ["remote", "Remote"]]} onChange={value => dirty(job.key, { work_arrangement: z.enum(["on_site", "hybrid", "remote"]).parse(value) })} />
        {(["city", "state"] as const).map(field => <div key={field} className="space-y-2"><Label htmlFor={`${job.key}-${field}`}>{field === "city" ? "City" : "State"}</Label><Input {...fieldProps(field)} id={`${job.key}-${field}`} value={job[field]} onChange={e => dirty(job.key, { [field]: e.target.value })} /></div>)}
        {(["salary_min", "salary_max"] as const).map(field => <div key={field} className="space-y-2"><Label htmlFor={`${job.key}-${field}`}>{field === "salary_min" ? "Pay minimum" : "Pay maximum"}</Label><Input {...fieldProps(field)} id={`${job.key}-${field}`} type="number" min={0} value={job[field] ?? ""} onChange={e => dirty(job.key, { [field]: e.target.value === "" ? null : Number(e.target.value) })} /></div>)}
        <Choice label="Pay period" id={`${job.key}-period`} value={job.salary_period ?? "year"} choices={[["hour", "Hour"], ["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"]]} onChange={value => dirty(job.key, { salary_period: z.enum(["hour", "day", "week", "month", "year"]).parse(value) })} />
        <div className="min-w-0 space-y-2 sm:col-span-2"><Label htmlFor={`${job.key}-description`}>Description</Label><RichTextEditor invalid={invalid("description")} id={`${job.key}-description`} ai={false} value={job.description} onChange={description => dirty(job.key, { description })} /></div>
      </fieldset>
      {!hasTrialPay(job) ? <p className="text-sm font-medium text-destructive">Add the pay</p> : null}
      {issues.length ? <div id={`${job.key}-errors`} role="alert" className="space-y-1">{issues.map(issue => <p key={issue.message} className="text-sm font-medium text-destructive">{issue.message}</p>)}</div> : null}
      {job.check_type_arrangement ? <p className="text-xs text-muted-foreground">Check job type and work arrangement</p> : null}
      {job.notices.map((notice, i) => <p key={i} className="text-xs text-muted-foreground">{notice}</p>)}
      {job.result ? <p role="status" className={job.sent || job.result === "Saved as draft" ? "text-sm text-success-fg" : "text-sm text-destructive"}>{job.result}</p> : null}
    </article>; })}
    {jobs.length ? <div className="flex flex-wrap gap-3"><Button disabled={!!busy || jobs.every(job => job.sent)} loading={busy === "saving"} loadingText="Saving drafts…" onClick={() => void save()}>Save all as drafts</Button><Button variant="outline" disabled={!!busy || !jobs.some(job => job.id && !job.sent && !job.unsaved)} loading={busy === "posting"} loadingText="Posting jobs…" onClick={() => void post()}>Post all to trial</Button></div> : null}
    {!jobs.length && ready && !busy ? <p className="text-sm text-muted-foreground">{text.trim() ? "Your jobs will appear below." : ""}</p> : null}
  </div>;
}
function Choice({ label, id, value, choices, onChange }: { label: string; id: string; value: string; choices: string[][]; onChange: (value: string) => void }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label><select id={id} value={value} onChange={e => onChange(e.target.value)} className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground">{choices.map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></div>;
}