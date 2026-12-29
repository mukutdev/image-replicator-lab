import { useState } from "react";
import { takeReturnTo } from "@/lib/auth";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Briefcase, Building2, Check } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SuccessOverlay, SUCCESS_MS, wait } from "@/components/motion/Motion";
import { pageHead } from "@/lib/seo";
import { homeFor, requireSignedIn, sessionQueryKey } from "@/lib/auth";
import { acceptTeamInvites } from "@/lib/team";
import { setMyRole, updateMyProfile } from "@/lib/db/profiles";
import { friendlyError } from "@/lib/db/errors";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  head: () => pageHead("What brings you here?", "Tell JobsAnytime whether you're looking for work or hiring."),
  beforeLoad: async ({ location, context }) => {
    const ctx = await requireSignedIn(location.href, context.queryClient);
    if (ctx.session.roles.length) { const back = takeReturnTo(); throw redirect(back ? { href: back } : ({ to: homeFor(ctx.session.roles) } as never)); }
    // Invited to a company's team: join it and go straight to the employer area.
    if ((await acceptTeamInvites(context.queryClient)).joined > 0) throw redirect({ to: "/employer" } as never);
    return ctx;
  },
  component: WelcomePage,
});

type Role = "candidate" | "employer";
const roles = [
  { id: "candidate" as const, icon: Briefcase, title: "Looking for work", text: "Get matched with jobs that fit you, with alerts by email or WhatsApp." },
  { id: "employer" as const, icon: Building2, title: "Hiring", text: "Post a job and let AI find the right candidates for you." },
];

function WelcomePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [role, setRole] = useState<Role | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const finish = async () => {
    if (!role) return;
    setBusy(true);
    setErr(null);
    try {
      // Save the name collected at signup (email confirmation delayed it).
      const pendingName = localStorage.getItem("ja:pending-name");
      if (pendingName) {
        localStorage.removeItem("ja:pending-name");
        await updateMyProfile({ full_name: pendingName });
      }
      await setMyRole(role);
      await qc.invalidateQueries({ queryKey: sessionQueryKey });
      setOk(true);
      await wait(SUCCESS_MS);
      const back = takeReturnTo();
      // Aron #12: new employers set up their company, then continue to what they started (posting, candidate search).
      const employerBack = back && /^\/(employer|post-a-job)(\/|\?|$)/.test(back) ? back : undefined;
      if (role === "employer") await navigate({ to: "/setup-company", search: employerBack ? { redirect: employerBack } : {} } as never);
      else if (back) await navigate({ href: back });
      else await navigate({ to: "/candidate" });
    } catch (e) {
      setErr(friendlyError(e));
      setBusy(false);
    }
  };

  return (
    <AuthLayout step={3} active={role === "candidate" ? "seeker" : role ?? undefined}>
      <SuccessOverlay show={ok} label={role === "employer" ? "You're set up to hire" : "You're all set"} />
      <h1 className="text-2xl font-bold text-ink">What brings you here?</h1>
      <p className="mt-1 text-muted-foreground">Your email is confirmed. Pick one to get started.</p>
      {err ? <p role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{err}</p> : null}
      <div role="radiogroup" className="mt-8 grid gap-3">
        {roles.map((r) => {
          const on = role === r.id;
          return (
            <button key={r.id} type="button" role="radio" aria-checked={on} onClick={() => setRole(r.id)}
              className={cn("flex items-start gap-4 rounded-xl border-2 p-5 text-left transition-colors",
                on ? "border-primary bg-primary/5" : "border-border hover:border-primary/40")}>
              <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-lg",
                on ? "bg-primary text-primary-foreground" : "bg-muted text-ink")}>
                <r.icon className="size-6" />
              </span>
              <span className="flex-1">
                <span className="block font-semibold text-ink">{r.title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{r.text}</span>
              </span>
              <span className={cn("mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border",
                on ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                {on ? <Check className="size-3" /> : null}
              </span>
            </button>
          );
        })}
      </div>
      <Button size="lg" className="mt-6 h-11 w-full" disabled={!role} loading={busy} loadingText="Saving…" onClick={finish}>
        Continue
      </Button>
      <Link to="/jobs" className="mt-4 block text-center text-sm font-medium text-muted-foreground hover:text-primary">
        Skip for now and browse jobs
      </Link>
    </AuthLayout>
  );
}
