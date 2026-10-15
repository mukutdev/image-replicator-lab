import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, CheckCircle2, Copy, Info, Loader2, MessageCircle, PauseCircle, PlayCircle, XCircle } from "lucide-react";
import { toast } from "sonner";
import { CategoryPicker, PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { categoryLabel } from "@/config/categories";
import { markets } from "@/mocks/markets";
import { WA_NUMBER, joinCode, waLink } from "@/lib/whatsapp";
import { setAlertCats, setAlertLocs, useAlertPrefs } from "@/lib/alert-prefs";

export const Route = createFileRoute("/candidate/whatsapp")({
  head: () => pageHead("WhatsApp alerts", "Message us once on WhatsApp to turn on job alerts. Pause or stop anytime."),
  component: WhatsAppPage,
});

type Stage = "start" | "waiting" | "replied" | "active" | "stopped";
const CANDIDATE_ID = "cand_001";

function WhatsAppPage() {
  const code = joinCode(CANDIDATE_ID);
  const [stage, setStage] = useState<Stage>("start");
  const step = stage === "start" || stage === "stopped" ? 0 : stage === "active" ? 2 : 1;

  // Mock: our reply arrives a few seconds after they message us.
  useEffect(() => {
    if (stage !== "waiting") return;
    const t = setTimeout(() => setStage("replied"), 3000);
    return () => clearTimeout(t);
  }, [stage]);

  const copy = () => { void navigator.clipboard?.writeText(`JOIN ${code}`); toast.success(`Copied "JOIN ${code}". Send it to ${WA_NUMBER} on WhatsApp.`); };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="WhatsApp alerts" description="Strong matches, sent straight to your phone." />

      <ol className="grid grid-cols-3 gap-2" aria-label="Activation steps">
        {["Message us", "Reply YES", "Active"].map((l, i) => (
          <li key={l} aria-current={i === step ? "step" : undefined}
            className={cn("rounded-lg border p-3 text-center text-xs font-semibold sm:text-sm", i === step ? "border-primary bg-primary/10 text-ink ring-2 ring-primary/30" : i < step ? "border-match-strong bg-match-strong text-match-strong-foreground" : "border-border bg-surface text-muted-foreground")}>
            <span className="nums mr-1">{i < step || stage === "active" ? <Check className="inline size-3.5" /> : `${i + 1}.`}</span>{l}
          </li>
        ))}
      </ol>

      <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        {step === 0 ? (
          <div className="space-y-4">
            <p className="font-semibold text-ink">{stage === "stopped" ? "WhatsApp alerts are off" : "Turn on WhatsApp alerts"}</p>
            <p className="text-sm text-muted-foreground">Tap the button. WhatsApp opens with the message <b className="nums text-ink">JOIN {code}</b> ready — just press send. Free, usually 2–4 messages a week.</p>
            <Button asChild size="lg" className="w-full">
              <a href={waLink(code)} target="_blank" rel="noreferrer" onClick={() => setStage("waiting")}><MessageCircle className="size-4" />Activate WhatsApp alerts</a>
            </Button>
          </div>
        ) : null}

        {stage === "waiting" ? (
          <p className="flex items-center gap-2 text-sm text-ink"><Loader2 className="size-4 animate-spin text-primary" />Waiting for your message…</p>
        ) : null}
        {stage === "replied" ? (
          <div className="space-y-4">
            <p className="flex items-start gap-2 text-sm text-ink"><MessageCircle className="mt-0.5 size-4 shrink-0 text-primary" />We replied on WhatsApp. Reply YES to confirm.</p>
            <Button variant="outline" className="w-full" onClick={() => setStage("active")}>I replied YES (demo)</Button>
          </div>
        ) : null}
        {step === 1 || stage === "start" ? (
          <div className="mt-4 rounded-lg bg-background p-3 text-sm">
            <p className="font-semibold text-ink">Didn't work? Copy the code</p>
            <p className="mt-1 text-muted-foreground">Send <b className="nums text-ink">JOIN {code}</b> to <span className="nums">{WA_NUMBER}</span> on WhatsApp.</p>
            <Button variant="outline" size="sm" className="mt-2" onClick={copy}><Copy className="size-4" />Copy code</Button>
          </div>
        ) : null}

        {stage === "active" ? (
          <div className="flex items-start gap-3 rounded-lg bg-match-strong p-4 text-match-strong-foreground">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
            <p className="text-sm font-semibold">Active ✓ We'll send your next match on WhatsApp.</p>
          </div>
        ) : null}
      </section>

      {stage === "active" ? <Preferences onStop={() => { setStage("stopped"); toast.success("All WhatsApp alerts stopped"); }} /> : null}

      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Info className="size-4" /> Reply STOP anytime to unsubscribe.</p>
    </div>
  );
}

function Preferences({ onStop }: { onStop: () => void }) {
  const { cats, locs } = useAlertPrefs();
  const setCats = setAlertCats;
  const setLocs = setAlertLocs;
  const [freq, setFreq] = useState<"instant" | "daily">("instant");
  const [shabbos, setShabbos] = useState(true);
  const [paused, setPaused] = useState(false);
  const chip = "inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs font-medium text-ink";
  return (
    <section className="space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="font-semibold text-ink">Alert preferences</h2>
      {paused ? <p className="rounded-lg border border-featured bg-featured/10 p-3 text-sm text-ink">Alerts paused for 1 week.</p> : null}
      <div className="space-y-2">
        <Label>Which jobs should we send you?</Label>
        <CategoryPicker value={undefined} onChange={(v) => { if (!cats.some((c) => c.category === v.category && c.sub === v.sub)) setCats([...cats, v]); }} />
        <div className="flex flex-wrap gap-2">{cats.map((c) => <button key={c.category + (c.sub ?? "")} type="button" className={chip} onClick={() => setCats(cats.filter((x) => x !== c))}>{categoryLabel(c.category, c.sub)}<span aria-label="Remove">×</span></button>)}</div>
      </div>
      <div className="space-y-2">
        <Label>Locations</Label>
        <Select value="" onValueChange={(v) => !locs.includes(v) && setLocs([...locs, v])}>
          <SelectTrigger><SelectValue placeholder="Add a community" /></SelectTrigger>
          <SelectContent>{markets.map((m) => <SelectItem key={m.slug} value={m.slug}>{m.name}</SelectItem>)}</SelectContent>
        </Select>
        <div className="flex flex-wrap gap-2">{locs.map((s) => <button key={s} type="button" className={chip} onClick={() => setLocs(locs.filter((x) => x !== s))}>{markets.find((m) => m.slug === s)?.name ?? s}<span aria-label="Remove">×</span></button>)}</div>
      </div>
      <div className="space-y-2">
        <Label>How often</Label>
        <div className="grid grid-cols-2 gap-2">
          {([["instant", "Instant"], ["daily", "Daily summary"]] as const).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={freq === v} onClick={() => setFreq(v)} className={cn("rounded-lg border px-3 py-2 text-sm font-medium", freq === v ? "border-primary bg-primary/5 text-ink" : "border-border text-muted-foreground")}>{l}</button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="shabbos" className="text-sm text-ink">Pause on Shabbos and Yom Tov</Label>
        <Switch id="shabbos" checked={shabbos} onCheckedChange={setShabbos} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="outline" onClick={() => { setPaused(!paused); toast.success(paused ? "Alerts resumed" : "Alerts paused for 1 week"); }}>
          {paused ? <><PlayCircle className="size-4" />Resume alerts</> : <><PauseCircle className="size-4" />Pause for 1 week</>}
        </Button>
        <Button variant="outline" className="text-destructive hover:text-destructive" onClick={onStop}><XCircle className="size-4" />Stop all WhatsApp alerts</Button>
      </div>
    </section>
  );
}
