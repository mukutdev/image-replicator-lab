import { BufferedInput } from "@/components/jobsanytime/BufferedField";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useFormDraft } from "@/hooks/use-form-draft";
import { DraftNotice } from "@/components/jobsanytime/DraftNotice";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getJobApplicationsEmail, getJobById, setJobApplicationsEmail, updateJob, submitFreeJob } from "@/lib/db/jobs";
import { JobStatusTracker } from "@/components/employer/JobStatusTracker";
import { canResubmitJob } from "@/lib/job-review";
import { getHiddenSalary } from "@/lib/payments";
import { CHANGES_SENT_FOR_REVIEW, friendlyError } from "@/lib/db/errors";
import { RichTextEditor } from "@/components/jobsanytime/RichTextEditor";
import { descriptionShowsPay, HIDDEN_SALARY_IN_TEXT } from "@/lib/ai-job-writer";
import { toEditorHtml } from "@/lib/rich-text";
import { EMPLOYMENT, EXPERIENCE, labelOf, locationFields, validateJobForm, type ExperienceLevel, type JobFormErrors } from "@/lib/employer-jobs";
import { useSessionInfo } from "@/lib/auth";
import { Switch } from "@/components/ui/switch";
import { ReferralBonusField } from "@/components/jobsanytime/ReferralBonus";
import { referralSettingsQuery } from "@/lib/referrals";
import { bonusError } from "@/lib/referral-storage";
import { agencyClientsQuery } from "@/lib/agency-clients";
import { ClientDialog } from "@/components/employer/ClientDialog";
import { UpgradeFeaturedAction } from "@/components/employer/UpgradeFeaturedButton";
import { getMyCompany } from "@/lib/db/companies";
import { jobAiOrigin } from "@/lib/job-ai-origin";

type F = { title: string; description: string; location: string; employment: string; min: string; max: string; hide: boolean; commission?: boolean; experience: string; requireResume: boolean; appEmail: string; referralBonus: string; clientId: string; aiWritten?: boolean };

export function EditJobDialog({ job, onClose }: { job: { id: string; title: string } | null; onClose: () => void }) {
  return job ? <EditJobForm key={job.id} job={job} onClose={onClose} /> : null;
}
function EditJobForm({ job, onClose }: { job: { id: string; title: string }; onClose: () => void }) {
  const referralSettings = useQuery(referralSettingsQuery());
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: session } = useSessionInfo();
  const q = useQuery({ queryKey: ["employer", "job", session?.userId, job.id], queryFn: () => getJobById(job.id), enabled: !!session });
  const company = useQuery({ queryKey: ["employer", "my-company", session?.userId], queryFn: getMyCompany, enabled: !!session });
  const isAgency = company.data?.account_type === "agency";
  const clients = useQuery({ ...agencyClientsQuery(session?.userId ?? "", company.data?.id ?? ""), enabled: !!session && isAgency && !!company.data?.id });
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [f, setF] = useState<F | null>(null);
  const initial = useRef<F | null>(null);
  const autosave = useFormDraft({ storageKey: `ja:draft:edit-job:${job.id}`, value: f, enabled: !!f,
    onRestore: setF, onReset: () => { setF(initial.current); setErrs({}); },
  });
  const close = () => { if (autosave.confirmClose()) { if (f) autosave.saveNow(f); onClose(); } };
  const [errs, setErrs] = useState<JobFormErrors>({});
  useEffect(() => {
    const j = q.data;
    if (!j || initial.current) return;
    let cancelled = false;
    setErrs({});
    const fill = (min: number | null, max: number | null, appEmail: string) => {
      if (cancelled) return;
      const loaded: F = {
        title: j.title, description: toEditorHtml(j.description),
        aiWritten: j.ai_written,
        location: [j.address, j.city, `${j.state}${j.zip ? ` ${j.zip}` : ""}`].filter(Boolean).join(", "),
        employment: labelOf(EMPLOYMENT, j.employment_type),
        min: min != null ? String(min) : "", max: max != null ? String(max) : "",
        hide: j.hide_salary,
        commission: !!j.commission_only,
        experience: labelOf(EXPERIENCE, (j.experience_level ?? "any") as ExperienceLevel),
        requireResume: j.require_resume ?? false,
        appEmail,
        referralBonus: j.referral_bonus == null ? "" : String(j.referral_bonus),
        clientId: j.client_id ?? "",
      };
      initial.current = loaded; setF(loaded);
    };
    const salaryRead = j.hide_salary && j.post_type !== "free" && j.salary_min == null && j.salary_max == null
      // Paid post with hidden salary: the numbers live outside the jobs row.
      ? getHiddenSalary(j.id).then((s) => [s?.salary_min ?? null, s?.salary_max ?? null] as const).catch(() => [null, null] as const)
      : Promise.resolve([j.salary_min, j.salary_max] as const);
    void Promise.all([salaryRead, getJobApplicationsEmail(j.id).catch(() => null)])
      .then(([[min, max], email]) => fill(min, max, email ?? ""));
    return () => { cancelled = true; };
  }, [q.data]);
  const free = q.data?.post_type === "free";

  const save = useMutation({
    mutationFn: async (v: F) => {
      const j = q.data;
      if (!j) throw new Error("The job hasn't loaded yet.");
      const employment = EMPLOYMENT[v.employment];
      if (!employment) throw new Error("Choose an employment type.");
      const textChanged = v.title.trim() !== j.title || v.description !== toEditorHtml(j.description);
      const result = await updateJob(j.id, {
        ai_written: v.aiWritten ?? j.ai_written,
        ...(textChanged ? { title: v.title, description: v.description } : {}),
        employment_type: employment,
        ...locationFields(v.location),
        commission_only: !!v.commission,
        salary_min: !v.commission && v.min ? +v.min : null, salary_max: !v.commission && v.max ? +v.max : null,
        salary_period: !v.commission && (v.min || v.max) ? (j.salary_period ?? "year") : null,
        hide_salary: free || v.commission ? false : v.hide,
        experience_level: EXPERIENCE[v.experience] ?? "any",
        require_resume: v.requireResume,
        ...(referralSettings.data?.enabled ? { referral_bonus: v.referralBonus ? Number(v.referralBonus) : null } : {}),
        ...(isAgency ? { client_id: v.clientId || null } : {}),
      });
      // Empty value clears the extra applications email.
      await setJobApplicationsEmail(j.id, v.appEmail);
      if (canResubmitJob(j)) { await submitFreeJob(j.id); return { ...result, requeued: true }; }
      return result;
    },
    onSuccess: (r) => {
      autosave.clear();
      toast.success(r.requeued ? CHANGES_SENT_FOR_REVIEW : "Job saved");
      void qc.invalidateQueries({ queryKey: ["employer"] });
      onClose();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const submit = () => {
    if (!f || !q.data) return;
    const bonusIssue = referralSettings.data?.enabled ? bonusError(f.referralBonus ?? "", referralSettings.data.min_bonus) : undefined;
    if (bonusIssue) { toast.error(bonusIssue); return; }
    const e = validateJobForm({ title: f.title, description: f.description, category: q.data.category_slug, employment: f.employment, location: f.location, min: f.min, max: f.max, commission: !!f.commission }, free ? "free" : "standard");
    setErrs(e);
    if (!Object.keys(e).length) save.mutate(f);
  };
  const set = (k: keyof F) => (v: string) => { if (f) { autosave.markChanged(); setF({ ...f, [k]: v }); } };
  const err = (k: keyof JobFormErrors) => (errs[k] ? <span role="alert" className="block text-xs text-destructive">{errs[k]}</span> : null);
  const live = q.data?.status === "active" || q.data?.status === "paused";

  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit job</DialogTitle>
          <DialogDescription>{live ? "Changing the title or description sends a live job back for review." : "Update the details of this post."}</DialogDescription>
        </DialogHeader>
        {q.data ? <JobStatusTracker job={q.data} onEdit={() => document.getElementById("ej-title")?.focus()} /> : null}
        {q.data ? <UpgradeFeaturedAction job={q.data} jobId={job.id} className="w-fit" /> : null}
        <DraftNotice timestamp={autosave.restoredAt} onDiscard={autosave.discard} />
        <Button variant="link" className="justify-start px-0" onClick={() => {
          if (!autosave.confirmClose()) return;
          if (f) autosave.saveNow(f);
          onClose();
          void navigate({ to: "/employer/prescreening/$jobId", params: { jobId: job.id } });
        }}>Set up candidate screening</Button>
        {!f ? (
          q.isError ? <p role="alert" className="text-sm text-destructive">{friendlyError(q.error)}</p> : <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="space-y-4">
            {isAgency ? (
              <div className="space-y-1.5">
                <Label>Client (optional)</Label>
                <Select value={f.clientId || "none"} onValueChange={(v) => { if (v === "__add") { setAddClientOpen(true); return; } autosave.markChanged(); setF({ ...f, clientId: v === "none" ? "" : v }); }}>
                  <SelectTrigger aria-label="Client"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No client</SelectItem>
                    {(clients.data ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id} disabled={!!c.archived_at && c.id !== f.clientId}>
                        {c.name}{c.archived_at ? " (archived)" : ""}
                      </SelectItem>
                    ))}
                    <SelectItem value="__add">+ Add new client</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Only your team sees the client. The job shows your agency as the poster.</p>
              </div>
            ) : null}
            <div className="space-y-1.5"><Label htmlFor="ej-title">Job title</Label><BufferedInput id="ej-title" maxLength={120} value={f.title} onValueChange={set("title")} />{err("title")}</div>
            <div className="space-y-1.5"><Label htmlFor="ej-desc">Description</Label><RichTextEditor id="ej-desc" value={f.description} onChange={set("description")} invalid={!!errs.description} hideSalary={!free && f.hide}
              onAiComplete={(html, previous) => { const next = { ...f, description: html, aiWritten: jobAiOrigin("rewrite") }; setF(next); autosave.saveNow(next, previous); }}
              hasRecoveredUndo={autosave.hasUndo} onRecoveredUndo={() => { const previous = autosave.undo(); if (previous !== undefined) { const next = { ...f, description: previous }; setF(next); autosave.saveNow(next); } return previous; }}
            />{err("description")}
              {!free && f.hide && descriptionShowsPay(f.description) ? <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-ink">{HIDDEN_SALARY_IN_TEXT}</p> : null}</div>
            <div className="space-y-1.5"><Label htmlFor="ej-loc">Location</Label><BufferedInput id="ej-loc" maxLength={120} placeholder="City, ST or street, City, ST ZIP" value={f.location} onValueChange={set("location")} />{err("location")}</div>
            <div className="space-y-1.5">
              <Label>Employment type</Label>
              <Select value={f.employment} onValueChange={set("employment")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.keys(EMPLOYMENT).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Experience level</Label>
              <Select value={f.experience} onValueChange={set("experience")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.keys(EXPERIENCE).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="ej-require-resume" checked={f.requireResume} onCheckedChange={(v) => { autosave.markChanged(); setF({ ...f, requireResume: v }); }} />
              <Label htmlFor="ej-require-resume" className="text-sm font-normal text-ink">Require a resume</Label>
            </div>
            <p className="-mt-2 text-xs text-muted-foreground">Applicants must have a resume on their profile.</p>
            <div className="space-y-1.5">
              <Label htmlFor="ej-app-email">Send applications to (optional)</Label>
              <BufferedInput id="ej-app-email" type="email" inputMode="email" maxLength={200} placeholder="you@example.com" value={f.appEmail} onValueChange={set("appEmail")} />
              <p className="text-xs text-muted-foreground">We'll also email each new applicant to this address. It's never shown on the job.</p>
            </div>
            <ReferralBonusField value={f.referralBonus ?? ""} onChange={set("referralBonus")} />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="ej-min">Salary min</Label><BufferedInput id="ej-min" disabled={!!f.commission} inputMode="numeric" className="nums" value={f.min} transform={(v) => v.replace(/\D/g, "")} onValueChange={set("min")} /></div>
              <div className="space-y-1.5"><Label htmlFor="ej-max">Salary max</Label><BufferedInput id="ej-max" disabled={!!f.commission} inputMode="numeric" className="nums" value={f.max} transform={(v) => v.replace(/\D/g, "")} onValueChange={set("max")} />{err("max")}</div>
            </div>
            {err("salary")}{err("min")}
            <label className="flex items-center gap-2 text-sm text-ink">
              <Checkbox checked={!!f.commission} onCheckedChange={(v) => setF({ ...f, commission: v === true, ...(v === true ? { min: "", max: "" } : {}) })} />
              Commission only (no base pay) — shows as "Commission only"
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <Checkbox checked={!free && f.hide} disabled={free} onCheckedChange={(v) => setF({ ...f, hide: v === true })} />
              Hide salary on the listing{free ? " (not available on free posts)" : ""}
            </label>
          </div>
        )}
        <DialogFooter>
          <p className="text-xs text-muted-foreground" role="status">{autosave.status}</p>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button disabled={!f} loading={save.isPending} loadingText="Saving…" onClick={submit}>{q.data && canResubmitJob(q.data) ? "Save & resubmit" : "Save changes"}</Button>
        </DialogFooter>
        {addClientOpen && company.data ? <ClientDialog companyId={company.data.id} onClose={() => setAddClientOpen(false)} onSaved={(id) => { if (f) { autosave.markChanged(); setF({ ...f, clientId: id }); } }} /> : null}
      </DialogContent>
    </Dialog>
  );
}
