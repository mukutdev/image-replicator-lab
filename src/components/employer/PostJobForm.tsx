import { useEffect, useRef, useState, type ReactNode } from "react";
import { track } from "@/lib/site-analytics";
import { FormLayout, PageContainer } from "@/components/app";
import { PostJobAside } from "@/components/employer/PostJobAside";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Briefcase, Check, Clock, DollarSign, MapPin, Rocket, Sparkles, Star } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { CategoryPicker, type CategoryValue } from "@/components/jobsanytime";
import { categoryLabel, OTHER_SLUG, professionalTitle, suggestCategories } from "@/config/categories";
import { PostingCheckout, type SubmitOutcome, type CheckoutDraft } from "@/components/employer/PostingCheckout";
import { useFormDraft } from "@/hooks/use-form-draft";
import { BufferedInput, BufferedTextarea } from "@/components/jobsanytime/BufferedField";
import { DraftNotice } from "@/components/jobsanytime/DraftNotice";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { referralSettingsQuery } from "@/lib/referrals";
import { bonusError } from "@/lib/referral-storage";
import { ReferralBonusBadge, ReferralBonusField } from "@/components/jobsanytime/ReferralBonus";
import { RichTextEditor } from "@/components/jobsanytime/RichTextEditor";
import { RichDescription } from "@/components/jobsanytime/RichDescription";
import { htmlToText } from "@/lib/rich-text";
import { createJob, getJobById, hasOpenFreePost, listCompanyJobTitles, setJobApplicationsEmail, updateJob } from "@/lib/db/jobs";
import { canReusePostingDraft } from "@/lib/posting-draft";
import { jobAiOrigin } from "@/lib/job-ai-origin";
import { FAIR_HIRING_NOTE, findFairHiringIssues } from "@/lib/fair-hiring";
import { EXPERIENCE, labelOf, type ExperienceLevel } from "@/lib/employer-jobs";
import { DbFriendlyError, friendlyError } from "@/lib/db/errors";
import type { PostType } from "@/lib/db/types";
import { ARRANGEMENT, composeDescription, EMPLOYMENT, locationFields, PAID_DRAFT, SUBMITTED_FOR_REVIEW, validateJobForm, type JobFormErrors } from "@/lib/employer-jobs";
import { formatSalary } from "@/lib/public-jobs";
import { parseLocation, validateSalary } from "@/lib/employer-jobs";
import { postTypeFor } from "@/lib/employer-launch";
import { LocationField } from "@/components/employer/LocationField";
import { AI_GENERIC_ERROR, AiWriterMessage, descriptionShowsPay, HIDDEN_SALARY_IN_TEXT, generateJobPost, toFormFields, validPair, warmUpJobWriter, type SalaryPeriod } from "@/lib/ai-job-writer";
import { AiProgress, AI_GENERATE_STEPS } from "@/components/jobsanytime/AiProgress";
import { agencyClientsQuery } from "@/lib/agency-clients";
import { ClientDialog } from "@/components/employer/ClientDialog";
import type { getMyCompany } from "@/lib/db/companies";
import { employerDraftKey, GUEST_DRAFT_KEY } from "@/lib/guest-post";

export type PostJobSearch = { step?: string; pack?: string; session_id?: string; client?: string; from?: string };
type Company = NonNullable<Awaited<ReturnType<typeof getMyCompany>>>;
/** guest = the public /post-a-job page: same form, no company/session, ends with Submit instead of checkout. */
export type PostJobFormProps =
  | { guest?: false; company: Company; userId: string; search: PostJobSearch; fromGuest?: boolean }
  | { guest: true; onGuestSubmit: () => void; aiSignInHref: string };

interface Draft {
  title: string; category: string; location: string; min: string; max: string;
  job_type: string; work_mode: string; description: string;
  responsibilities: string; requirements: string; benefits: string;
  experience: string; requireResume: boolean; appEmail: string; referralBonus: string;
  aiWritten?: boolean;
  commission?: boolean;
}

/** Aron Dec 29 (#11): a pasted job often names where to send resumes; use that address (not no-reply ones) as the application email. */
export function emailFromText(text: string): string {
  const found = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? [];
  const ok = found.map((e) => e.replace(/[.,;:]+$/, "")).find((e) => !/^(no-?reply|do-?not-?reply|mailer-daemon)@/i.test(e));
  return ok ? ok.toLowerCase() : "";
}
const emptyDraft: Draft = { title: "", category: "", location: "", min: "", max: "", job_type: "Full-time", work_mode: "On-site", description: "", responsibilities: "", requirements: "", benefits: "", experience: "Any level", requireResume: false, appEmail: "", referralBonus: "", aiWritten: jobAiOrigin("manual") };

const steps = ["Describe", "Review details", "Preview", "Choose how to post"];
type SavedJobForm = { step: number; prompt: string; d: Draft; boost: boolean; cat?: CategoryValue | undefined; alts: CategoryValue[]; aiPick?: CategoryValue | undefined; otherDesc: string; rawTitle: string; period: SalaryPeriod; checkout: CheckoutDraft; notices?: string[]; separateLists?: boolean; manual?: boolean; clientId?: string | null };
const defaultCheckout: CheckoutDraft = { method: "free", plan: null, hideSalary: false, agree: false };

/** The one Post a Job form, used by /employer/jobs/new and the public /post-a-job page. */
export function PostJobForm(props: PostJobFormProps) {
  const guest = props.guest === true;
  const company = props.guest ? null : props.company;
  const userId = props.guest ? null : props.userId;
  const search: PostJobSearch = props.guest ? {} : props.search;
  const fromGuest = !props.guest && !!props.fromGuest;
  const referralSettings = useQuery(referralSettingsQuery());
  const referralError = (value: string) => referralSettings.data?.enabled ? bonusError(value, referralSettings.data.min_bonus) : undefined;
  const [step, setStep] = useState(0);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [flash, setFlash] = useState(false); // brief highlight on AI-filled fields
  const [d, setD] = useState<Draft>(emptyDraft);
  const [boost, setBoost] = useState(false);
  const [cat, setCat] = useState<CategoryValue | undefined>();
  const [alts, setAlts] = useState<CategoryValue[]>([]);
  const [aiPick, setAiPick] = useState<CategoryValue | undefined>();
  const [otherDesc, setOtherDesc] = useState("");
  const [rawTitle, setRawTitle] = useState("");
  const [period, setPeriod] = useState<SalaryPeriod>("year");
  const [genError, setGenError] = useState("");
  const [aiLimited, setAiLimited] = useState(false);
  const [notices, setNotices] = useState<string[]>([]);
  const [separateLists, setSeparateLists] = useState(false);
  const [manual, setManual] = useState(false);
  const [catTouched, setCatTouched] = useState(false);
  const [pastJobs, setPastJobs] = useState<{ id: string; title: string; created_at: string }[] | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [copying, setCopying] = useState("");
  const navigate = useNavigate();
  const [checkout, setCheckout] = useState<CheckoutDraft>(defaultCheckout);
  const isAgency = company?.account_type === "agency";
  const clients = useQuery({ ...agencyClientsQuery(userId ?? "", company?.id ?? ""), enabled: isAgency && !!userId && !!company });
  const activeClients = (clients.data ?? []).filter((c) => !c.archived_at);
  const [clientId, setClientId] = useState<string | null>(null);
  const [addClientOpen, setAddClientOpen] = useState(false);
  // Preselect the client from ?client= once the agency's clients have loaded.
  useEffect(() => {
    if (!isAgency || clientId || !search.client || !clients.data) return;
    if (activeClients.some((c) => c.id === search.client)) setClientId(search.client);
  }, [isAgency, clientId, search.client, clients.data, activeClients]);
  const snapshot: SavedJobForm = { step, prompt, d, boost, cat, alts, aiPick, otherDesc, rawTitle, period, checkout, notices, separateLists, manual, clientId };
  const restore = (s: SavedJobForm) => {
    setStep(Math.max(0, Math.min(guest ? 2 : 3, s.step))); setPrompt(s.prompt); setD({ ...emptyDraft, ...s.d }); setBoost(s.boost);
    setCat(s.cat); setAlts(s.alts); setAiPick(s.aiPick); setOtherDesc(s.otherDesc); setRawTitle(s.rawTitle); setPeriod(s.period); setCheckout(s.checkout ?? defaultCheckout);
    setManual(!!s.manual); setCatTouched(false); setClientId(s.clientId ?? null);
    setNotices(s.notices ?? []); setSeparateLists(s.separateLists ?? !!(s.d.responsibilities.trim() || s.d.requirements.trim() || s.d.benefits.trim()));
  };
  // A job started on /post-a-job lands on the final step (prices) once the employer has signed in.
  const autosave = useFormDraft({ storageKey: userId ? employerDraftKey(userId) : GUEST_DRAFT_KEY, value: snapshot, onRestore: (s: SavedJobForm) => { restore(s); if (fromGuest) setStep(3); },
    onReset: () => { restore({ step: 0, prompt: "", d: emptyDraft, boost: false, alts: [], otherDesc: "", rawTitle: "", period: "year", checkout: defaultCheckout, notices: [], separateLists: false, manual: false }); setErrs({}); setGenError(""); },
  });
  const qc = useQueryClient();
  const [errs, setErrs] = useState<JobFormErrors>({});
  const [salaryTouched, setSalaryTouched] = useState(false);
  const selectedType = postTypeFor(checkout.method);
  const salaryErrors = salaryTouched ? validateSalary(d.min, d.max, selectedType, !!d.commission, period) : {};
  const [freeBlocked, setFreeBlocked] = useState(false);
  const warmed = useRef(false);
  // Every step (e.g. "Preview job", "Continue to publish") opens at the top, not where the last step was scrolled to (Aron Dec 9).
  const topRef = useRef<HTMLDivElement>(null);
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    topRef.current?.scrollIntoView({ block: "start" });
    // Analytics funnel: 1 = job written (AI or by hand), 2 = preview, 3 = choose how to post.
    if (step === 1) track("job_post_started", { guest: !!guest });
    else if (step === 2) track("job_post_preview", { guest: !!guest });
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  // Warm the AI writer only once the employer starts describing the job, so the manual paths send no AI request.
  const warmUp = () => { if (warmed.current) return; warmed.current = true; warmUpJobWriter(); };
  // Manual path: free keyword category suggestion from the title (no AI).
  useEffect(() => {
    if (!manual || catTouched || step !== 1) return;
    const t = setTimeout(() => {
      if (d.title.trim().length < 3) return;
      const hits = suggestCategories(d.title, htmlToText(d.description));
      const toV = (h: (typeof hits)[number]) => ({ category: h.category.slug, sub: h.sub?.slug });
      const top = hits[0] ? toV(hits[0]) : undefined;
      setCat(top); setAiPick(top); setAlts(hits.slice(1, 3).map(toV));
    }, 500);
    return () => clearTimeout(t);
  }, [manual, catTouched, step, d.title, d.description]);
  const fairIssues = step === 1 ? findFairHiringIssues(d.title, htmlToText(d.description)) : [];
  const startManual = () => {
    const next: SavedJobForm = { ...snapshot, step: 1, d: emptyDraft, cat: undefined, aiPick: undefined, alts: [], otherDesc: "", rawTitle: "", period: "year", notices: [], separateLists: false, manual: true };
    restore(next); setErrs({}); setGenError("");
    autosave.saveNow(next);
  };
  const openPast = () => {
    setShowPast((v) => !v);
    if (pastJobs === null && company) void listCompanyJobTitles(company.id).then(setPastJobs).catch(() => { setPastJobs([]); toast.error("We couldn't load your past jobs. Please try again."); });
  };
  const copyJob = async (id: string) => {
    setCopying(id);
    try {
      const j = await getJobById(id);
      if (!j) throw new Error();
      const draft: Draft = { ...emptyDraft, aiWritten: jobAiOrigin("copy", j.ai_written), title: `${j.title} (copy)`.slice(0, 120), description: j.description ?? "",
        location: [j.address, j.city, `${j.state}${j.zip ? ` ${j.zip}` : ""}`].filter(Boolean).join(", "),
        min: j.salary_min != null ? String(j.salary_min) : "", max: j.salary_max != null ? String(j.salary_max) : "", commission: !!j.commission_only,
        job_type: labelOf(EMPLOYMENT, j.employment_type), work_mode: labelOf(ARRANGEMENT, j.work_arrangement),
        experience: labelOf(EXPERIENCE, (j.experience_level ?? "any") as ExperienceLevel), requireResume: j.require_resume ?? false, referralBonus: j.referral_bonus == null ? "" : String(j.referral_bonus) };
      const c = j.category_slug ? { category: j.category_slug, sub: j.subcategory_slug ?? undefined } : undefined;
      const next: SavedJobForm = { ...snapshot, step: 1, d: draft, cat: c, aiPick: undefined, alts: [], otherDesc: "", rawTitle: "", period: (j.salary_period ?? "year") as SalaryPeriod, notices: [], separateLists: false, manual: true, clientId: j.client_id ?? null };
      restore(next); setCatTouched(true); setErrs({}); setGenError("");
      autosave.saveNow(next);
    } catch { toast.error("We couldn't copy that job. Please try again."); }
    finally { setCopying(""); }
  };
  useEffect(() => { if (step === 3 && company) void hasOpenFreePost(company.id).then(setFreeBlocked).catch(() => {}); }, [step, company]);
  const form = () => ({ title: d.title, description: d.description, category: cat?.category ?? "", employment: d.job_type, location: d.location, min: d.min, max: d.max, commission: !!d.commission });
  const toPreview = () => {
    const bonusIssue = referralError(d.referralBonus);
    if (bonusIssue) { toast.error(bonusIssue); return; }
    setSalaryTouched(true);
    const e = validateJobForm(form(), selectedType, period);
    if (cat?.category === OTHER_SLUG && !otherDesc.trim()) e.category = "Describe the job type";
    // Aron #36: the optional applications email is checked here too, before the preview.
    if (d.appEmail.trim() && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(d.appEmail.trim())) e.appEmail = "Enter a valid email, e.g. hiring@yourcompany.com";
    else if (d.appEmail.trim() && /\.(con|cmo|ocm|vom|xom|comm)$/i.test(d.appEmail.trim())) e.appEmail = "Check the end of the email — did you mean .com?";
    setErrs(e);
    if (Object.keys(e).length) { toast.error(Object.values(e)[0] ?? "Check the job details."); return; }
    setStep(2);
  };
  const submit = async ({ postType, hideSalary }: { postType: PostType; hideSalary: boolean }): Promise<SubmitOutcome | null> => {
    const bonusIssue = referralError(d.referralBonus);
    if (bonusIssue) { toast.error(bonusIssue); return null; }
    const e = validateJobForm(form(), postType, period);
    if (Object.keys(e).length) { toast.error(Object.values(e)[0] ?? "Check the job details."); return null; }
    const category = cat;
    const employment = EMPLOYMENT[d.job_type];
    if (!category || !employment || !company) return null;
    const values = {
      company_id: company.id, title: d.title, description: composeDescription(d),
      ai_written: d.aiWritten ?? false,
      category_slug: category.category, subcategory_slug: category.sub ?? null,
      employment_type: employment, work_arrangement: ARRANGEMENT[d.work_mode] ?? "on_site",
      ...locationFields(d.location),
      commission_only: !!d.commission,
      salary_min: !d.commission && d.min ? +d.min : null, salary_max: !d.commission && d.max ? +d.max : null, salary_period: !d.commission && (d.min || d.max) ? period : null,
      hide_salary: d.commission ? false : hideSalary, post_type: postType,
      experience_level: EXPERIENCE[d.experience] ?? "any", require_resume: d.requireResume,
      referral_bonus: referralSettings.data?.enabled && d.referralBonus ? Number(d.referralBonus) : null,
      ...(isAgency ? { client_id: clientId } : {}),
    };
    const blockedMsg = "You already have an open free post. Close it or choose a paid post.";
    // Optional extra applications email; the job is already saved, so errors only toast.
    const saveAppEmail = async (jobId: string) => {
      if (!d.appEmail.trim()) return;
      try { await setJobApplicationsEmail(jobId, d.appEmail); } catch (err) { toast.error(friendlyError(err)); }
    };
    try {
      if (postType === "standard" || postType === "featured" || postType === "plan" || postType === "trial") {
        // Saved as a draft; checkout redirects to Stripe, or the plan/pack submit RPC takes it from here.
        const rememberedId = autosave.checkoutJobId;
        if (rememberedId) {
          const existing = await getJobById(rememberedId);
          if (canReusePostingDraft(existing, company.id)) {
            const { company_id: _companyId, ...updates } = values;
            await updateJob(rememberedId, updates);
            await saveAppEmail(rememberedId);
            autosave.saveNow(snapshot, undefined, rememberedId);
            return { jobId: rememberedId };
          }
        }
        const created = await createJob(values);
        if (!created) throw new Error("The job couldn't be saved. Please try again.");
        await saveAppEmail(created.id);
        autosave.saveNow(snapshot, undefined, created.id);
        return { jobId: created.id };
      }
      if (postType !== "free") {
        const created = await createJob(values);
        if (created) await saveAppEmail(created.id);
        autosave.clear();
        toast.success("Saved as draft");
        return { done: { title: "Saved as draft", text: PAID_DRAFT, ...(created ? { jobId: created.id } : {}) } };
      }
      if (freeBlocked) {
        const created = await createJob(values, { asDraft: true });
        if (created) await saveAppEmail(created.id);
        autosave.clear();
        toast.message(blockedMsg);
        return { done: { title: "Saved as draft", text: `${blockedMsg} Your post was saved as a draft.`, ...(created ? { jobId: created.id } : {}) } };
      }
      let postedJobId: string | undefined;
      try {
        const created = await createJob(values);
        if (created) { postedJobId = created.id; await saveAppEmail(created.id); }
      } catch (err) {
        if (!(err instanceof DbFriendlyError) || err.message !== blockedMsg) throw err;
        const created = await createJob(values, { asDraft: true });
        if (created) await saveAppEmail(created.id);
        autosave.clear();
        return { done: { title: "Saved as draft", text: `${blockedMsg} Your post was saved as a draft.`, ...(created ? { jobId: created.id } : {}) } };
      }
      autosave.clear();
      toast.success(SUBMITTED_FOR_REVIEW);
      return { done: { title: SUBMITTED_FOR_REVIEW, text: "We'll check your post and put it live soon. It stays up for 30 days once approved.", ...(postedJobId ? { jobId: postedJobId } : {}) } };
    } catch (err) {
      toast.error(friendlyError(err));
      return null;
    } finally {
      void qc.invalidateQueries({ queryKey: ["employer"] });
    }
  };
  const clientName = company?.name ?? "Your company";

  const generate = async () => {
    if (loading) return;
    setLoading(true); setGenError(""); setAiLimited(false);
    try {
      const res = await generateJobPost(prompt.trim(), checkout.hideSalary);
      const f = toFormFields(res);
      setRawTitle("");
      const generated = { ...emptyDraft, appEmail: emailFromText(prompt), aiWritten: jobAiOrigin("generate"), title: f.title, description: f.description, job_type: f.job_type, work_mode: f.work_mode, location: f.location, min: f.min, max: f.max, responsibilities: "", requirements: "", benefits: "" };
      setD(generated);
      setNotices(f.notices); setSeparateLists(false);
      setPeriod(f.period);
      const top = validPair(res);
      const seen = new Set([`${top?.category}|${top?.sub}`]);
      const altList = (res.alternatives ?? []).map(validPair).filter((a): a is NonNullable<typeof a> => {
        if (!a) return false; const k = `${a.category}|${a.sub}`; if (seen.has(k)) return false; seen.add(k); return true;
      }).slice(0, 2);
      setCat(top); setAiPick(top); setAlts(altList); setErrs({});
      setStep(1);
      autosave.saveNow({ ...snapshot, d: generated, period: f.period, cat: top, aiPick: top, alts: altList, rawTitle: "", step: 1, notices: f.notices, separateLists: false }, d.description);
      setFlash(true);
      setTimeout(() => setFlash(false), 1600);
    } catch (err) {
      if (err instanceof AiWriterMessage) { setGenError(err.message); setAiLimited(err.status === 429); toast.error(err.message); }
      else { toast.error(AI_GENERIC_ERROR); fallbackGenerate(); }
    } finally {
      setLoading(false);
    }
  };
  /** Fallback only when the AI writer can't be reached: simple keyword matching. */
  const fallbackGenerate = () => {
    {
      const firstLine = prompt.split(/[.,\n]/)[0] ?? "";
      const titleGuess = /sales ?(lady|girl|man|woman|person)|salesperson|showroom/i.test(prompt) ? "Showroom Sales Associate" : professionalTitle(firstLine.replace(/^(need|looking for|hiring)\s+(a|an)?\s*/i, "").slice(0, 60));
      setRawTitle(firstLine);
      const hits = suggestCategories(titleGuess, prompt);
      const toV = (h: (typeof hits)[number]) => ({ category: h.category.slug, sub: h.sub?.slug });
      const top = hits[0] ? toV(hits[0]) : undefined;
      const pastedEmail = emailFromText(prompt);
      setD((x) => ({ ...x, title: titleGuess || x.title, appEmail: x.appEmail || pastedEmail }));
      setCat(top); setAiPick(top); setAlts(hits.slice(1, 3).map(toV));
      setStep(1);
      setNotices([]);
      autosave.saveNow({ ...snapshot, d: { ...d, title: titleGuess || d.title, appEmail: d.appEmail || pastedEmail }, cat: top, aiPick: top, alts: hits.slice(1, 3).map(toV), rawTitle: firstLine, step: 1, notices: [] }, d.description);
    }
  };
  // Aron C24: once "Hide salary" is chosen (paid options only), the preview hides it too.
  const previewSalary = formatSalary({ commission_only: !!d.commission, salary_min: d.min ? +d.min : null, salary_max: d.max ? +d.max : null, salary_period: period, hide_salary: checkout.hideSalary && !["free", "trial"].includes(checkout.method ?? "free"), post_type: "standard" });
  const set = (k: keyof Draft) => (v: string) => { autosave.markChanged(); setD({ ...d, [k]: v }); };
  // Visitors never see the plan step here; prices appear only after sign-in, on the final step.
  // Aron C28: visitors see the same 4 steps (the last one shows options + prices, then sign-up).
  const shownSteps = steps;
  const guestSubmit = () => { if (props.guest) { track("job_post_submitted", { guest: true, tier: "signup_first" }); autosave.saveNow(); props.onGuestSubmit(); } };

  return (
    <PageContainer size="default" className="mx-auto max-w-[1440px]">
      <div ref={topRef} className="scroll-mt-24" aria-hidden />
      {guest ? null : <Link to="/employer/jobs" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />Your jobs</Link>}
      <PageHeader title="Post a job" description={step === 3 ? "Your job is ready. Choose the right reach for your next hire." : "Create a great job post, your way."} />
      {fromGuest ? null : <DraftNotice timestamp={autosave.restoredAt} onDiscard={autosave.discard} />}
      <FormLayout className={step === 3 ? "max-w-none" : ""} aside={step === 3 ? undefined : <PostJobAside step={step} steps={shownSteps} title={d.title} location={d.location} />}>

      <ol aria-label="Posting progress" className="flex items-center gap-2 border-b border-border pb-6">
        {shownSteps.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} className="flex min-w-0 flex-1 items-center gap-2">
            <span className={cn("nums flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold", i < step ? "bg-primary text-primary-foreground" : i === step ? "border-2 border-primary text-primary" : "border border-border text-muted-foreground")}>
              {i < step ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={cn("hidden text-xs sm:inline lg:text-sm", i === step ? "font-semibold text-ink" : "text-muted-foreground")}>{s}</span>
            {i < shownSteps.length - 1 ? <span className="h-px flex-1 bg-border" /> : null}
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <section data-tour="post-ai" className="rounded-xl border border-border bg-surface p-5 sm:p-6">
            <>
              <Label htmlFor="describe" className="text-base font-semibold text-ink">Describe the job in your own words</Label>
              <p className="mt-1 text-sm text-muted-foreground">What will they do, where, what hours, and roughly what it pays. Messy notes are fine.</p>
              <div className="relative mt-4">
              <BufferedTextarea id="describe" rows={8} maxLength={3000} value={prompt} disabled={loading} onFocus={warmUp} onValueChange={(v) => { setPrompt(v); setGenError(""); }} className="text-base"
                placeholder="e.g. Need a friendly salesperson for our furniture showroom in Lakewood, on Route 9. Hours, pay, what they will do…" />
              {loading ? (
                <div className="absolute inset-0 flex items-center justify-center rounded-md bg-surface/90 p-4">
                  <AiProgress active={loading} steps={AI_GENERATE_STEPS} className="w-full max-w-md" />
                </div>
              ) : null}
              </div>
              {genError ? <p className="mt-2 text-sm text-destructive" role="alert">{genError}{aiLimited && props.guest ? <> <Link to="/login" search={{ redirect: props.aiSignInHref }} className="font-semibold text-primary underline">Sign in to keep using AI</Link></> : null}</p> : null}
              <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button type="button" disabled={loading} className="text-sm text-primary hover:underline disabled:opacity-50" onClick={() => setPrompt("Need a friendly salesperson for our furniture showroom in Lakewood, on Route 9. You'll help customers on the floor, follow up on leads, and keep the displays looking sharp. Hours: Mon–Thu 10–7, Fri 10–3, Sun 11–5. Full time. Some sales or retail experience preferred, but we'll train the right person. Pays $50–60k a year plus commission.")}>Use an example</button>
                <Button size="lg" onClick={() => void generate()} loading={loading} loadingText="Writing your job post…" disabled={prompt.trim().length < 10}><Sparkles className="size-4" />Generate from description</Button>
              </div>
              <div className="mt-5 flex flex-col items-start gap-2 border-t border-border pt-4 text-sm">
                <button data-tour="post-manual" type="button" disabled={loading} className="text-primary hover:underline disabled:opacity-50" onClick={startManual}>I already have a job post – fill it in myself</button>
                {guest ? null : <button type="button" disabled={loading} className="text-primary hover:underline disabled:opacity-50" aria-expanded={showPast} onClick={openPast}>Copy a previous job</button>}
                {showPast ? (
                  pastJobs === null ? <p className="text-muted-foreground">Loading your jobs…</p>
                  : pastJobs.length === 0 ? <p className="text-muted-foreground">You haven't posted any jobs yet.</p>
                  : <ul className="w-full divide-y divide-border rounded-lg border border-border">
                      {pastJobs.map((j) => (
                        <li key={j.id}><button type="button" disabled={!!copying} onClick={() => void copyJob(j.id)} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted disabled:opacity-50">
                          <span className="min-w-0 truncate font-medium text-ink">{j.title}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">{copying === j.id ? "Copying…" : new Date(j.created_at).toLocaleDateString()}</span>
                        </button></li>
                      ))}
                    </ul>
                ) : null}
              </div>
            </>
        </section>
      ) : null}

      {step === 1 ? (
        <section className={cn("space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6", flash && "animate-pop ring-2 ring-primary/40")}>
          <p className="flex items-center gap-2 rounded-lg bg-primary/5 px-3 py-2 text-sm text-ink"><Sparkles className="size-4 text-primary" />{manual ? "Fill in your job details below. AI is only used if you click a rewrite button." : "Generated from your description. Edit anything below."}</p>
          {notices.length ? <section className="space-y-2 rounded-lg border border-primary/15 bg-primary/5 px-3 py-3" aria-labelledby="ai-adjustments">
            <h2 id="ai-adjustments" className="text-sm font-semibold text-ink">What we adjusted</h2>
            <ul className="space-y-1.5">{notices.map((notice, i) => <li key={i} className="flex items-start gap-2 text-sm text-foreground"><Check className="mt-0.5 size-3.5 shrink-0 text-primary" /><span className="min-w-0 break-words">{notice}</span></li>)}</ul>
          </section> : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            {isAgency ? (
              <Field label="Client (optional)" className="sm:col-span-2">
                <Select value={clientId ?? "none"} onValueChange={(v) => { if (v === "__add") { setAddClientOpen(true); return; } setClientId(v === "none" ? null : v); }}>
                  <SelectTrigger aria-label="Client"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No client</SelectItem>
                    {activeClients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    <SelectItem value="__add">+ Add new client</SelectItem>
                  </SelectContent>
                </Select>
                <span className="text-xs text-muted-foreground">Only your team sees the client. The job shows your agency as the poster.</span>
              </Field>
            ) : null}
            <Field label="Job title" className="sm:col-span-2">
              <BufferedInput value={d.title} maxLength={120} onValueChange={set("title")} />{errs.title ? <Err>{errs.title}</Err> : null}
              {rawTitle && rawTitle.trim().toLowerCase() !== d.title.toLowerCase() ? <span className="text-xs text-muted-foreground">AI suggested a professional, gender-neutral title. You can edit it.</span> : null}
            </Field>
            {aiPick ? (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm sm:col-span-2">
                <p className="flex flex-wrap items-center gap-1.5 text-ink">
                  <Sparkles className="size-4 text-primary" aria-hidden />{manual ? "Suggested:" : "AI suggested:"} <span className="font-semibold">{categoryLabel(aiPick.category, aiPick.sub)}</span>
                  <span className="text-muted-foreground">·</span>
                  <button type="button" className="font-medium text-primary hover:underline" onClick={() => document.getElementById("job-category")?.click()}>Change</button>
                </p>
                {alts.length ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="text-xs text-muted-foreground">Or:</span>
                    {alts.map((a) => (
                      <button key={a.category + a.sub} type="button" onClick={() => { setCat(a); setCatTouched(true); }} className={cn("rounded-full border px-2.5 py-0.5 text-xs", cat?.sub === a.sub && cat?.category === a.category ? "border-primary bg-primary/10 text-ink" : "border-border bg-surface text-ink hover:border-primary")}>{categoryLabel(a.category, a.sub)}</button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
            <Field tourTarget="post-category" label="Category (required) › Subcategory (recommended)" className="sm:col-span-2">
              <CategoryPicker id="job-category" value={cat} onChange={(v) => { setCat(v); setCatTouched(true); }} />
              {cat && !cat.sub ? <span className="text-xs text-muted-foreground">Adding a subcategory helps the right people find this job.</span> : null}
            </Field>
            {cat?.category === OTHER_SLUG ? (
              <Field label="Describe the job type" className="sm:col-span-2"><BufferedInput value={otherDesc} maxLength={80} placeholder="e.g. Sukkah builder" onValueChange={setOtherDesc} /></Field>
            ) : null}
            <div data-tour="post-location"><LocationField value={d.location} onChange={(v) => { set("location")(v); if (errs.location && parseLocation(v)) setErrs(({ location: _gone, ...rest }) => rest); }} />{errs.location ? <Err>{errs.location}</Err> : null}</div>
            <Field label="Salary period"><Select disabled={!!d.commission} value={period} onValueChange={(v) => setPeriod(v as SalaryPeriod)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{(["hour", "day", "week", "month", "year"] as const).map((p) => <SelectItem key={p} value={p}>Per {p}</SelectItem>)}</SelectContent></Select></Field>
            <Field tourTarget="post-salary" label="Salary min ($)" required={selectedType === "free" && !d.commission}><BufferedInput disabled={!!d.commission} aria-label="Salary minimum" aria-invalid={!!salaryErrors.min} inputMode="numeric" className="nums" value={d.min} onBlur={() => setSalaryTouched(true)} transform={(v) => v.replace(/\D/g, "")} onValueChange={set("min")} />{salaryErrors.min && d.min ? <Err>{salaryErrors.min}</Err> : null}</Field>
            <Field label="Salary max ($)" required={selectedType === "free" && !d.commission}><BufferedInput disabled={!!d.commission} aria-label="Salary maximum" aria-invalid={!!salaryErrors.max} inputMode="numeric" className="nums" value={d.max} onBlur={() => setSalaryTouched(true)} transform={(v) => v.replace(/\D/g, "")} onValueChange={set("max")} />{salaryErrors.max && d.max ? <Err>{salaryErrors.max}</Err> : null}</Field>
            <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2"><Checkbox checked={!!d.commission} onCheckedChange={(v) => { autosave.markChanged(); setD({ ...d, commission: v === true, ...(v === true ? { min: "", max: "" } : {}) }); }} />Commission only (no base pay) — shows as "Commission only" instead of a salary</label>
            <ReferralBonusField value={d.referralBonus} onChange={set("referralBonus")} />
            <Field label="Employment type"><Pick value={d.job_type} options={["Full-time", "Part-time", "Temporary", "Contract", "Internship"]} onChange={set("job_type")} /></Field>
            <Field label="Work arrangement"><Pick value={d.work_mode} options={["On-site", "Hybrid", "Remote"]} onChange={set("work_mode")} /></Field>
            <Field label="Experience level"><Pick value={d.experience} options={["Any level", "Entry level", "Mid level", "Senior level"]} onChange={set("experience")} /></Field>
            <div data-tour="post-applications" className="space-y-1.5">
              <Label htmlFor="require-resume" className="text-sm font-medium text-ink">Require a resume</Label>
              <div className="flex items-center gap-2 pt-1">
                <Switch id="require-resume" checked={d.requireResume} onCheckedChange={(v) => { autosave.markChanged(); setD({ ...d, requireResume: v }); }} />
                <span className="text-xs text-muted-foreground">Applicants must have a resume on their profile.</span>
              </div>
            </div>
            <Field label="Send applications to (optional)" className="sm:col-span-2">
              <BufferedInput type="email" inputMode="email" maxLength={200} placeholder="you@example.com" value={d.appEmail} onValueChange={(v) => { set("appEmail")(v); if (errs.appEmail) setErrs(({ appEmail: _gone, ...rest }) => rest); }} aria-invalid={!!errs.appEmail} />
              {errs.appEmail ? <span className="text-xs text-destructive" role="alert">{errs.appEmail}</span> : null}
              <span className="text-xs text-muted-foreground">We'll also email each new applicant to this address. It's never shown on the job.</span>
            </Field>
          </div>
          <Field label="Description" className="sm:col-span-2"><RichTextEditor value={d.description} onChange={set("description")} invalid={!!errs.description} hideSalary={checkout.hideSalary}
            {...(props.guest ? { aiSignInHref: props.aiSignInHref } : {})}
            onAiComplete={(html, previous) => { const next = { ...snapshot, d: { ...d, description: html, aiWritten: jobAiOrigin("rewrite") } }; setD(next.d); autosave.saveNow(next, previous); }}
            hasRecoveredUndo={autosave.hasUndo} onRecoveredUndo={() => { const previous = autosave.undo(); if (previous !== undefined) { const next = { ...snapshot, d: { ...d, description: previous } }; setD(next.d); autosave.saveNow(next); } return previous; }}
          />{errs.description ? <Err>{errs.description}</Err> : null}
            {checkout.hideSalary && descriptionShowsPay(d.description) ? <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-ink">{HIDDEN_SALARY_IN_TEXT}</p> : null}</Field>
          <Button type="button" variant="link" className="h-auto justify-start px-0 text-sm" aria-expanded={separateLists} aria-controls="separate-job-lists" onClick={() => setSeparateLists((v) => !v)}>{separateLists ? "− Hide separate lists (optional)" : "+ Add separate lists (optional)"}</Button>
          {separateLists ? <div id="separate-job-lists" className="space-y-5">
            <Field label="Responsibilities (optional, one per line)"><BufferedTextarea rows={4} value={d.responsibilities} onValueChange={set("responsibilities")} /></Field>
            <Field label="Requirements (optional, one per line)"><BufferedTextarea rows={4} value={d.requirements} onValueChange={set("requirements")} /></Field>
            <Field label="Benefits (optional, one per line)"><BufferedTextarea rows={4} value={d.benefits} onValueChange={set("benefits")} /></Field>
          </div> : null}
          {fairIssues.length ? (
            <div role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-3 text-sm text-ink">
              <p className="font-medium">{FAIR_HIRING_NOTE}</p>
              <p className="mt-2 flex flex-wrap gap-1.5">{fairIssues.map((p) => <mark key={p} className="rounded bg-warning/30 px-1.5 py-0.5 text-ink">{p}</mark>)}</p>
            </div>
          ) : null}
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(0)}>Back</Button>
            <Button disabled={!cat} onClick={toPreview}>Preview job</Button>
          </div>
        </section>
      ) : null}

      {step === 2 ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px] xl:grid-cols-1">
          <article className="rounded-xl border border-border bg-surface p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Public preview</p>
            <p className="mt-4 text-sm font-medium text-muted-foreground">{clientName}</p>
            <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-bold text-ink">
              {d.title}
              {boost ? <span className="inline-flex items-center gap-1 rounded-full bg-featured/15 px-2 py-0.5 text-xs font-semibold text-ink"><Star className="size-3 fill-featured text-featured" />Featured</span> : null}
            </h2>
            <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><MapPin className="size-4" />{d.location}</span>
              {previewSalary ? <span className="nums flex items-center gap-1"><DollarSign className="size-4" />{previewSalary}</span> : null}
              <span className="flex items-center gap-1"><Briefcase className="size-4" />{d.job_type} · {d.work_mode}</span>
              <span className="flex items-center gap-1"><Clock className="size-4" />Just now</span>
            </dl>
            {/* Aron C34: the referral bonus shows here the same way as on the live job page. */}
            {Number(d.referralBonus) > 0 && !referralError(d.referralBonus) ? <div className="mt-3"><ReferralBonusBadge bonus={Number(d.referralBonus)} /></div> : null}
            <div className="mt-6 space-y-6 border-t border-border pt-6">
              {htmlToText(d.description) ? <Block title="About the role"><RichDescription value={d.description} className="text-sm" /></Block> : null}
              {d.responsibilities.trim() ? <Block title="Responsibilities"><Bullets text={d.responsibilities} /></Block> : null}
              {d.requirements.trim() ? <Block title="Requirements"><Bullets text={d.requirements} /></Block> : null}
              {d.benefits.trim() ? <Block title="Benefits"><Bullets text={d.benefits} /></Block> : null}
            </div>
          </article>
          <div className="space-y-4 xl:flex xl:flex-row-reverse xl:justify-start xl:gap-3 xl:space-y-0">
            {/* Aron Dec 9: visitors no longer get an extra "Choose how to post" page before signing up (they chose again after sign-up).
                They go straight to the free sign-up, which brings them back to the real Choose how to post step with this job kept. */}
            <Button size="lg" className="w-full xl:w-auto" onClick={guest ? guestSubmit : () => setStep(3)}>Continue to publish</Button>
            <Button variant="ghost" className="w-full xl:w-auto" onClick={() => setStep(1)}>Back to edit</Button>
          </div>
        </div>
      ) : null}

      {step === 3 && !guest && userId ? (
        <PostingCheckout
          key={autosave.restoredAt ?? "new"}
          savedSelection={checkout}
          onSelectionChange={setCheckout}
          hasSalary={!!d.commission || (!!d.min && !!d.max)}
          hasTrialSalary={!!d.commission || !!d.min || !!d.max}
          userId={userId}
          jobTitle={d.title}
          jobLocation={d.location}
          freeBlocked={freeBlocked}
          onSubmit={submit}
          onSubmitted={() => { track("job_post_submitted", { guest: false }); autosave.clear(); void qc.invalidateQueries({ queryKey: ["employer"] }); }}
          onBeforeRedirect={() => { autosave.saveNow(); }}
          returnSearch={search}
          onReturnHandled={() => void navigate({ to: "/employer/jobs/new", search: {}, replace: true })}
          onBack={() => setStep(2)}
          onDone={() => void navigate({ to: "/employer/jobs" })}
        />
      ) : null}
      </FormLayout>
      <p className="text-xs text-muted-foreground" role="status" aria-live="polite">{autosave.status}</p>
      {addClientOpen && company ? <ClientDialog companyId={company.id} onClose={() => setAddClientOpen(false)} onSaved={(id) => setClientId(id)} /> : null}
    </PageContainer>
  );
}

function Err({ children }: { children: ReactNode }) {
  return <span role="alert" className="block text-xs text-destructive">{children}</span>;
}
function Field({ label, children, className, tourTarget, required }: { label: string; children: ReactNode; className?: string | undefined; tourTarget?: string; required?: boolean }) {
  return <div data-tour={tourTarget} className={cn("space-y-1.5", className)}><Label className="text-sm font-medium text-ink">{label}{required ? <span className="ml-0.5 text-destructive" aria-hidden="true">*</span> : null}</Label>{children}</div>;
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
