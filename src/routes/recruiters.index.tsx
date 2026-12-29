import { canonicalUrl } from "@/config/site";
import { useEffect, useRef, useState } from "react";
import { useRoleShown } from "@/components/home/useWhoChoice";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ClipboardList, MessagesSquare, Users, Video } from "lucide-react";
import { toast } from "sonner";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useSessionInfo } from "@/lib/auth";
import { getMyCompany } from "@/lib/db/companies";
import { pageHead } from "@/lib/seo";
import { recruiterTrialAction, startTrial, trialDaysLeft, trialQuery, TRIAL_POSITION_LABEL, TRIAL_POSITIONS } from "@/lib/recruiter-trial";
import { HeroArt } from "@/components/home/HeroArt";
import { WHATSAPP_NUMBER } from "@/config/contact";

const TRIAL_DIGITS = WHATSAPP_NUMBER.replace(/\D/g, "");
const TRIAL_CHAT = TRIAL_DIGITS ? `https://wa.me/${TRIAL_DIGITS}?text=${encodeURIComponent("Hi, I'm a recruiter and I'd like to ask about a free trial on JobsAnytime.")}` : null;
export const Route = createFileRoute("/recruiters/")({
  validateSearch: (s: Record<string, unknown>): { start?: string } => typeof s["start"] === "string" || typeof s["start"] === "number" ? { start: String(s["start"]) } : {},
  head: () => ({ ...pageHead("For Recruiters & Staffing Agencies", "Post once, get matched candidates, prescreened interviews and community-wide reach. Monthly plans for verified agencies. Ask us about a free trial."), links: [{ rel: "canonical", href: canonicalUrl("/recruiters") }] }), component: RecruitersPage,
});
function RecruitersPage() {
  useRoleShown();
  const { start } = Route.useSearch();
  const { data: session, known } = useSessionInfo();
  const navigate = useNavigate(); const qc = useQueryClient();
  const isEmployer = !!session?.roles.includes("employer");
  const trial = useQuery({ ...trialQuery(session?.userId ?? ""), enabled: known && isEmployer, retry: false });
  const action = recruiterTrialAction(isEmployer, trial.data);
  const waitingForTrial = isEmployer && trial.isPending;
  const [open, setOpen] = useState(false); const [positions, setPositions] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [ended, setEnded] = useState(false);
  const resumed = useRef(false);
  const begin = async () => {
    if (busy || !known || waitingForTrial) return;
    if (isEmployer && trial.isError) return;
    if (action === "continue") { await navigate({ to: "/employer/recruiter/paste" }); return; }
    if (action === "plans") { await navigate({ to: "/employer/billing", hash: "plans" }); return; }
    if (!session) { await navigate({ to: "/signup", search: { as: "recruiter", redirect: "/recruiters?start=1" } }); return; }
    if (!session.roles.includes("employer")) { setError("Please use an employer account to start your recruiter trial."); return; }
    setBusy(true); setError("");
    try {
      const company = await qc.fetchQuery({ queryKey: ["employer", "my-company", session.userId], queryFn: getMyCompany, staleTime: 60_000 });
      if (!company) { await navigate({ to: "/setup-company", search: { type: "agency", redirect: "/recruiters?start=1" } }); return; }
      setOpen(true);
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); } finally { setBusy(false); }
  };
  useEffect(() => { if (start === "1" && known && !waitingForTrial && !trial.isError && !resumed.current) { resumed.current = true; void begin(); } }, [start, known, waitingForTrial, trial.isError, action]);
  const activate = async () => {
    if (!positions || busy) return;
    setBusy(true); setError("");
    try {
      const trial = await startTrial(positions);
      await Promise.all([qc.invalidateQueries({ queryKey: ["employer"] }), qc.invalidateQueries({ queryKey: ["session-info"] })]);
      if (trial.already && !trial.active) { setEnded(true); return; }
      if (trial.already) toast.info("Your trial is already running");
      await navigate({ to: "/employer/recruiter/paste" });
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); } finally { setBusy(false); }
  };
  // Dec 14 (Mukut): the picture was pinned to the screen's right edge (cards cut off, big empty middle on wide screens).
  // Now text and picture share one centered two-column row, like the homepage hero.
  return <PublicLayout><section className="relative overflow-hidden bg-gradient-to-br from-primary/5 via-surface to-surface">
    <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10">
    <div className="min-w-0">
      <p className="mb-4 text-sm font-semibold uppercase text-primary">For recruiters</p>
      <h1 className="max-w-xl text-4xl font-bold leading-tight text-ink sm:text-5xl lg:text-[3.5rem]">Hire faster with JobsAnytime</h1>
      <p className="mt-5 max-w-lg text-lg text-muted-foreground">Post once, get matched candidates, prescreened interviews and community-wide reach.</p>
      {/* Aron (Dec 30): no self-serve trial button. Recruiters see the plans and ask us for a trial; a trial already running keeps its button. */}
      {action === "continue" ? <>
        <Button size="lg" className="mt-7 h-auto min-h-12 whitespace-normal" disabled={!known || waitingForTrial || (isEmployer && trial.isError)} loading={busy} loadingText="Opening your trial…" onClick={() => void begin()}>Go to your trial <ArrowRight className="size-4 shrink-0" /></Button>
        {trial.data ? <p className="mt-3 max-w-lg text-sm text-muted-foreground">{`Free trial: ${trialDaysLeft(trial.data.ends_at)} days left · ${trial.data.active_posts} / 50 active jobs`}</p> : null}
      </> : <div className="mt-7 flex flex-wrap gap-3">
        <Button asChild size="lg" className="h-auto min-h-12 whitespace-normal"><Link to="/pricing">See plans and pricing <ArrowRight className="size-4 shrink-0" /></Link></Button>
        {TRIAL_CHAT ? <Button asChild size="lg" variant="outline" className="h-auto min-h-12 whitespace-normal"><a href={TRIAL_CHAT} target="_blank" rel="noopener noreferrer">Ask about a free trial</a></Button> : null}
      </div>}
      {isEmployer && trial.error ? <p role="alert" className="mt-3 text-sm text-destructive">{trial.error.message}</p> : null}
      {!open && error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
    </div>
    <HeroArt className="pointer-events-none hidden lg:block" />
    </div></section>
    <section className="mx-auto grid max-w-7xl gap-4 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
      {([{ title: "Post once", text: "Paste all your jobs at the same time.", Icon: ClipboardList }, { title: "Matched candidates", text: "Find people who fit your open roles.", Icon: Users }, { title: "Prescreened interviews", text: "Review interviews before you meet.", Icon: Video }, { title: "Reach across the community", text: "Active in NY & NJ communities now, expanding.", Icon: MessagesSquare }]).map(({ title, text, Icon }) => <article key={title} className="rounded-lg border border-border bg-surface p-5"><Icon className="mb-4 size-6 text-primary" /><h2 className="font-semibold text-ink">{title}</h2><p className="mt-2 text-sm text-muted-foreground">{text}</p></article>)}
    </section>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md"><DialogHeader><DialogTitle>{ended ? "Your free trial has ended" : "How many positions do you currently have open?"}</DialogTitle><DialogDescription>{ended ? "Choose a plan to keep posting." : "Pick one to start your free trial."}</DialogDescription></DialogHeader>
      {ended ? <Button asChild><Link to="/employer/billing" hash="plans">See plans</Link></Button> : <><RadioGroup value={positions} onValueChange={setPositions} className="gap-3">{TRIAL_POSITIONS.map(value => <Label key={value} htmlFor={`positions-${value}`} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3"><RadioGroupItem id={`positions-${value}`} value={value} />{TRIAL_POSITION_LABEL[value]}</Label>)}</RadioGroup><Button disabled={!positions} loading={busy} loadingText="Starting your trial…" onClick={() => void activate()}>Start free trial</Button></>}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </DialogContent></Dialog>
  </PublicLayout>;
}
