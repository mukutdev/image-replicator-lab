import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Trash2, Copy, MoreHorizontal, Pause, Pencil, Play, Plus, Rocket, Star, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { employerJobs, type EmployerJob, type EmployerJobStatus } from "@/mocks";
import { RecurringInfo, type RecurringSub } from "@/components/employer/RecurringPlan";
import { addDays, fmtDate, money, PERIOD_DAYS } from "@/lib/pricing";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { PLAN_LIMITS, POSTINGS_USED, RENEW_PRICE } from "@/lib/plans-config";
import { currentEmployer } from "@/mocks";
import { ApplicantsSheet } from "@/components/employer/ApplicantsSheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/employer/jobs/")({
  head: () => pageHead("Your jobs", "Manage your job posts, applications and AI matches."),
  component: EmployerJobs,
});

const statusStyle: Record<EmployerJobStatus, { label: string; className: string }> = {
  pending: { label: "Pending approval", className: "bg-primary/10 text-primary" },
  expired: { label: "Expired", className: "bg-destructive/10 text-destructive" },
  active: { label: "Active", className: "bg-match-strong text-match-strong-foreground" },
  paused: { label: "Paused", className: "bg-featured/15 text-ink" },
  closed: { label: "Closed", className: "bg-muted text-muted-foreground" },
  draft: { label: "Draft", className: "border border-dashed border-border text-muted-foreground" },
};

function StatusTag({ s }: { s: EmployerJobStatus }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", statusStyle[s].className)}>{statusStyle[s].label}</span>;
}

function EmployerJobs() {
  const [jobs, setJobs] = useState(employerJobs);
  const [del, setDel] = useState<EmployerJob | null>(null);
  const [apps, setApps] = useState<EmployerJob | null>(null);
  const appsBtn = (j: EmployerJob) => <button type="button" disabled={!j.applications} onClick={() => setApps(j)} className="nums font-semibold text-ink underline-offset-2 hover:text-primary hover:underline disabled:no-underline disabled:opacity-60">{j.applications}</button>;
  const [subs, setSubs] = useState<Record<string, RecurringSub>>(() => {
    const mk = (startOffset: number): RecurringSub => { const start = addDays(new Date(), -startOffset); return { start, end: addDays(start, PERIOD_DAYS), price: 82, cancelled: false }; };
    return { ej_01: mk(12), ej_03: mk(4) };
  });
  const [renew, setRenew] = useState<EmployerJob | null>(null);
  const [renewWith, setRenewWith] = useState<"pay" | "plan">("pay");
  const [planUsed, setPlanUsed] = useState(POSTINGS_USED);
  const planLeft = Math.max(0, PLAN_LIMITS[currentEmployer.plan as keyof typeof PLAN_LIMITS].postings - planUsed);
  const expiry = (j: EmployerJob) => {
    if (j.status === "expired") return <Button size="sm" variant="outline" className="mt-2" onClick={() => { setRenewWith("pay"); setRenew(j); }}><RefreshCw className="size-4" />Renew</Button>;
    if (j.status !== "active" || j.expires_in == null) return null;
    return (
      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        Expires on {fmtDate(addDays(new Date(), j.expires_in))}
        {j.expires_in <= 3 ? <span className="inline-flex items-center gap-1 rounded-full bg-featured/15 px-2 py-0.5 font-semibold text-ink"><AlertTriangle className="size-3" />Expires in {j.expires_in} day{j.expires_in === 1 ? "" : "s"}</span> : null}
      </p>
    );
  };
  const update = (id: string, patch: Partial<EmployerJob>) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...patch } : j)));

  const actions = (j: EmployerJob) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${j.title}`}><MoreHorizontal className="size-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild><Link to="/employer/jobs/new"><Pencil className="size-4" />Edit</Link></DropdownMenuItem>
        {j.status === "active" ? (
          <DropdownMenuItem onClick={() => update(j.id, { status: "paused" })}><Pause className="size-4" />Pause</DropdownMenuItem>
        ) : j.status === "paused" ? (
          <DropdownMenuItem onClick={() => update(j.id, { status: "active" })}><Play className="size-4" />Resume</DropdownMenuItem>
        ) : null}
        <DropdownMenuItem disabled={j.boosted || j.status !== "active"} onClick={() => { update(j.id, { boosted: true }); toast.success(`${j.title} is now featured`); }}><Rocket className="size-4" />Boost</DropdownMenuItem>
        <DropdownMenuItem onClick={() => { setJobs((js) => [{ ...j, id: j.id + "-copy" + js.length, title: `${j.title} (copy)`, status: "draft", applications: 0, matches: 0, views: 0, boosted: false, posted: "—" }, ...js]); toast.success("Draft copy created"); }}><Copy className="size-4" />Duplicate</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={j.status === "closed"} className="text-destructive focus:text-destructive" onClick={() => update(j.id, { status: "closed", boosted: false })}><XCircle className="size-4" />Close</DropdownMenuItem>
        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDel(j)}><Trash2 className="size-4" />Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const title = (j: EmployerJob) => (
    <div className="min-w-0">
      <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
        {j.title}
        {j.boosted ? <span className="inline-flex items-center gap-1 rounded-full bg-featured/15 px-2 py-0.5 text-[11px] font-semibold text-ink"><Star className="size-3 fill-featured text-featured" />Featured</span> : null}
      </p>
      <p className="text-xs text-muted-foreground">{j.location} · {j.job_type} · Posted {j.posted}</p>
      {expiry(j)}
      {subs[j.id] ? <RecurringInfo title={j.title} sub={subs[j.id]!} onCancel={() => setSubs((s) => ({ ...s, [j.id]: { ...s[j.id]!, cancelled: true } }))} /> : null}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Your jobs"
        description={`${jobs.filter((j) => j.status === "active").length} active · ${jobs.length} total`}
        action={<Button asChild variant="outline"><Link to="/employer/jobs/new"><Plus className="size-4" />New job</Link></Button>}
      />

      <div className="hidden overflow-hidden rounded-xl border border-border bg-surface md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-5 py-3 font-semibold">Job</th>
              <th className="px-3 py-3 font-semibold">Status</th>
              <th className="px-3 py-3 text-right font-semibold">Applications</th>
              <th className="px-3 py-3 text-right font-semibold">AI matches</th>
              <th className="px-3 py-3 text-right font-semibold">Views</th>
              <th className="px-3 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {jobs.map((j) => (
              <tr key={j.id} className={cn(j.status === "closed" && "opacity-60")}>
                <td className="px-5 py-4">{title(j)}</td>
                <td className="px-3 py-4"><StatusTag s={j.status} /></td>
                <td className="px-3 py-4 text-right">{appsBtn(j)}</td>
                <td className="nums px-3 py-4 text-right text-ink">{j.matches}</td>
                <td className="nums px-3 py-4 text-right text-muted-foreground">{j.views}</td>
                <td className="px-3 py-4 text-right">{actions(j)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {jobs.map((j) => (
          <li key={j.id} className={cn("rounded-xl border border-border bg-surface p-4", j.status === "closed" && "opacity-60")}>
            <div className="flex items-start justify-between gap-2">{title(j)}{actions(j)}</div>
            <div className="mt-3 flex items-center justify-between">
              <StatusTag s={j.status} />
              <p className="nums text-xs text-muted-foreground">{appsBtn(j)} apps · <b className="text-ink">{j.matches}</b> matches · {j.views} views</p>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={!!renew} onOpenChange={(v) => !v && setRenew(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Renew “{renew?.title}”</DialogTitle>
            <DialogDescription>Your job goes live again for another 30 days.</DialogDescription>
          </DialogHeader>
          <RadioGroup value={renewWith} onValueChange={(v) => setRenewWith(v as "pay" | "plan")} className="gap-3">
            <Label htmlFor="rn-pay" className={cn("flex cursor-pointer items-center gap-3 rounded-lg border p-4 font-normal", renewWith === "pay" ? "border-primary bg-primary/5" : "border-border")}>
              <RadioGroupItem id="rn-pay" value="pay" /><span className="nums text-sm font-semibold text-ink">Renew for 30 days, {money(RENEW_PRICE)}</span>
            </Label>
            <Label htmlFor="rn-plan" className={cn("flex cursor-pointer items-center gap-3 rounded-lg border p-4 font-normal", planLeft === 0 && "opacity-50", renewWith === "plan" ? "border-primary bg-primary/5" : "border-border")}>
              <RadioGroupItem id="rn-plan" value="plan" disabled={planLeft === 0} /><span className="nums text-sm font-semibold text-ink">Use a posting from your plan ({planLeft} left)</span>
            </Label>
          </RadioGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenew(null)}>Cancel</Button>
            <Button onClick={() => {
              if (!renew) return;
              update(renew.id, { status: "active", expires_in: PERIOD_DAYS });
              if (renewWith === "plan") setPlanUsed((n) => n + 1);
              toast.success(renewWith === "plan" ? `${renew.title} renewed with a plan posting` : `${renew.title} renewed for ${money(RENEW_PRICE)}`);
              setRenew(null);
            }}>{renewWith === "plan" ? "Use plan posting" : `Pay ${money(RENEW_PRICE)} and renew`}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ApplicantsSheet job={apps} onClose={() => setApps(null)} />
      <AlertDialog open={!!del} onOpenChange={(v) => !v && setDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this job?</AlertDialogTitle>
            <AlertDialogDescription>This can't be undone. Applicants will no longer see it.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (del) { setJobs((js) => js.filter((x) => x.id !== del.id)); toast.success(`${del.title} deleted`); } setDel(null); }}>Delete job</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
