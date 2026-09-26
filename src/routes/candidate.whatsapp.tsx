import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Info, MessageCircle, PauseCircle, PlayCircle, XCircle } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/candidate/whatsapp")({
  head: () => pageHead("WhatsApp alerts", "Get matched jobs on WhatsApp. Verify your number, pause or stop anytime."),
  component: WhatsAppPage,
});

const phoneSchema = z.string().trim().regex(/^\+?[\d\s()-]{10,20}$/, "Enter a valid phone number, like +1 732 555 0142");

type Stage = "phone" | "code" | "active" | "paused" | "stopped";

function WhatsAppPage() {
  const [stage, setStage] = useState<Stage>("phone");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");

  const digits = phone.replace(/\D/g, "");
  const masked = `+${digits.slice(0, digits.length - 10) || "1"} (•••) •••-••${digits.slice(-2)}`;

  const sendCode = () => {
    const r = phoneSchema.safeParse(phone);
    if (!r.success) return setError(r.error.issues[0]?.message ?? "Invalid number");
    setError(null);
    setStage("code");
    toast("Demo code sent. Enter any 6 digits.");
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title="WhatsApp alerts" description="Strong matches, sent straight to your phone." />

      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-match-strong text-match-strong-foreground"><MessageCircle className="size-5" /></span>
          <div>
            <p className="font-semibold text-ink">
              {stage === "active" ? "WhatsApp alerts are on" : stage === "paused" ? "WhatsApp alerts are paused" : stage === "stopped" ? "WhatsApp alerts are off" : "Turn on WhatsApp alerts"}
            </p>
            <p className="text-sm text-muted-foreground">
              {stage === "active" || stage === "paused" ? <span className="nums">{masked}</span> : "Free. Usually 2–4 messages a week."}
            </p>
          </div>
        </div>

        {stage === "phone" || stage === "stopped" ? (
          <div className="space-y-3">
            <Label htmlFor="wa-phone">WhatsApp number</Label>
            <Input id="wa-phone" type="tel" inputMode="tel" placeholder="+1 732 555 0142" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!error} />
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <Button className="w-full" onClick={sendCode}>Send verification code</Button>
          </div>
        ) : null}

        {stage === "code" ? (
          <div className="space-y-4">
            <p className="text-sm text-foreground">Enter the 6-digit code we sent to <span className="nums font-semibold text-ink">{phone}</span>.</p>
            <InputOTP autoFocus maxLength={6} value={code} onChange={setCode} inputMode="numeric" pattern="^[0-9]*$">
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="size-11 text-base" />)}
              </InputOTPGroup>
            </InputOTP>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setStage("phone")}>Change number</Button>
              <Button className="flex-1" disabled={code.length !== 6} onClick={() => { setStage("active"); setCode(""); }}>Verify</Button>
            </div>
          </div>
        ) : null}

        {stage === "active" ? (
          <div className="flex items-start gap-3 rounded-lg bg-match-strong p-4 text-match-strong-foreground">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
            <p className="text-sm">Your number is verified. We'll send your next Strong Match here.</p>
          </div>
        ) : null}

        {stage === "active" || stage === "paused" ? (
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {stage === "active" ? (
              <Button variant="outline" onClick={() => setStage("paused")}><PauseCircle className="size-4" />Pause alerts</Button>
            ) : (
              <Button variant="outline" onClick={() => setStage("active")}><PlayCircle className="size-4" />Resume alerts</Button>
            )}
            <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setStage("stopped")}><XCircle className="size-4" />Stop alerts</Button>
          </div>
        ) : null}
      </section>

      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Info className="size-4" /> Reply STOP anytime to unsubscribe.
      </p>
    </div>
  );
}
