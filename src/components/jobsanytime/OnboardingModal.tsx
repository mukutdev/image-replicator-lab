import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Check, FileText, SlidersHorizontal, Sparkles, UploadCloud } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ChoiceChip, toggleIn } from "./ChoiceChip";
import { cn } from "@/lib/utils";

const KEY = "ja_onboarding_done";

export function OnboardingModal() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [cats, setCats] = useState<string[]>(["Sales"]);
  const [locs, setLocs] = useState<string[]>(["Lakewood"]);
  const [wa, setWa] = useState(true);
  const [email, setEmail] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem(KEY)) setOpen(true);
  }, []);

  const close = () => {
    localStorage.setItem(KEY, "1");
    setOpen(false);
  };

  const steps = [
    { icon: FileText, title: "Add your resume", desc: "Upload one, or let AI help you build it in a few minutes." },
    { icon: SlidersHorizontal, title: "Set your job preferences", desc: "Tell us what you want so we only show jobs that fit." },
    { icon: Bell, title: "Turn on alerts", desc: "Hear about Strong Matches the moment they're posted." },
  ];
  const S = steps[step]!;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent className="max-w-lg gap-0 p-0">
        <div className="flex gap-1.5 px-6 pt-6">
          {steps.map((_, i) => <span key={i} className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-primary" : "bg-muted")} />)}
        </div>
        <div className="p-6">
          <p className="nums text-xs font-semibold uppercase tracking-wide text-muted-foreground">Step {step + 1} of 3</p>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary"><S.icon className="size-5" /></span>
            <DialogTitle className="text-xl">{S.title}</DialogTitle>
          </div>
          <DialogDescription className="mt-2">{S.desc}</DialogDescription>

          <div className="mt-6">
            {step === 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Link to="/resume" onClick={close} className="rounded-xl border border-border p-4 transition-colors hover:border-primary">
                  <UploadCloud className="size-5 text-primary" />
                  <p className="mt-3 font-semibold text-ink">Upload resume</p>
                  <p className="text-sm text-muted-foreground">PDF or DOCX. We read it for you.</p>
                </Link>
                <Link to="/candidate/resume" search={{ start: "guided" }} onClick={close} className="rounded-xl border border-border p-4 transition-colors hover:border-primary">
                  <Sparkles className="size-5 text-primary" />
                  <p className="mt-3 font-semibold text-ink">Build with AI</p>
                  <p className="text-sm text-muted-foreground">No resume? Answer a few questions.</p>
                </Link>
              </div>
            ) : null}
            {step === 1 ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">{["Sales", "Office Admin", "Operations", "Retail", "Warehouse", "Driver"].map((c) => <ChoiceChip key={c} label={c} selected={cats.includes(c)} onToggle={() => setCats(toggleIn(cats, c))} />)}</div>
                <div className="flex flex-wrap gap-2">{["Brooklyn", "Lakewood", "Monsey", "Passaic", "Manhattan"].map((c) => <ChoiceChip key={c} label={c} selected={locs.includes(c)} onToggle={() => setLocs(toggleIn(locs, c))} />)}</div>
              </div>
            ) : null}
            {step === 2 ? (
              <div className="divide-y divide-border rounded-xl border border-border">
                <label className="flex items-center justify-between p-4"><span className="text-sm font-semibold text-ink">WhatsApp</span><Switch checked={wa} onCheckedChange={setWa} /></label>
                <label className="flex items-center justify-between p-4"><span className="text-sm font-semibold text-ink">Email</span><Switch checked={email} onCheckedChange={setEmail} /></label>
              </div>
            ) : null}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-border px-6 py-4">
          <Button variant="ghost" onClick={step === 0 ? close : () => setStep(step - 1)}>{step === 0 ? "Skip for now" : "Back"}</Button>
          {step < 2 ? (
            <Button onClick={() => setStep(step + 1)}>Continue</Button>
          ) : (
            <Button onClick={close}><Check className="size-4" />Finish</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
