import { useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { AuthField, AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SuccessOverlay, SUCCESS_MS, wait } from "@/components/motion/Motion";
import { pageHead } from "@/lib/seo";
import { requireRole, safeRedirect, PAUSED_MESSAGE } from "@/lib/auth";
import { createMyCompany, getMyCompany } from "@/lib/db/companies";
import { friendlyError } from "@/lib/db/errors";
import { setEmployerType, type EmployerType } from "@/lib/employer-account";
import { hasGuestDraft } from "@/lib/guest-post";
import { acceptTeamInvites } from "@/lib/team";

export const Route = createFileRoute("/setup-company")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { type?: "agency"; redirect?: string } => { const path = safeRedirect(search["redirect"]); return { ...(search["type"] === "agency" ? { type: "agency" as const } : {}), ...(path ? { redirect: path } : {}) }; },
  head: () => pageHead("Set up your company", "Add your company details to start hiring on JobsAnytime."),
  beforeLoad: async ({ location, context, search }) => {
    const ctx = await requireRole("employer", location.href, context.queryClient);
    // Invited to a company's team: join it instead of creating a new company.
    if ((await acceptTeamInvites(context.queryClient)).joined > 0) throw redirect({ href: "/employer" });
    if (await context.queryClient.fetchQuery({ queryKey: ["employer", "my-company", ctx.session.userId], queryFn: getMyCompany })) throw redirect({ href: search.redirect ?? "/employer" });
    return ctx;
  },
  component: SetupCompany,
});

function SetupCompany() {
  const { session } = Route.useRouteContext();
  const navigate = useNavigate();
  const { queryClient } = Route.useRouteContext();
  const [f, setF] = useState({ name: "", city: "", state: "" });
  // Recruiters arrive with ?type=agency so the agency choice is already made.
  const { type: preset, redirect: returnPath } = Route.useSearch();
  const [type, setType] = useState<EmployerType>(preset ?? "company");
  const [err, setErr] = useState<Partial<Record<keyof typeof f, string>>>({});
  const [formErr, setFormErr] = useState<string | null>(session.suspended ? PAUSED_MESSAGE : null);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (session.suspended) return;
    const n: typeof err = {};
    if (f.name.trim().length < 2) n.name = "Enter your company name";
    if (!f.city.trim()) n.city = "Enter a city";
    if (f.state.trim().length < 2) n.state = "Enter a state";
    setErr(n);
    if (Object.keys(n).length) return;
    setBusy(true);
    setFormErr(null);
    try {
      await createMyCompany({ name: f.name, account_type: type, city: f.city, state: f.state.toUpperCase() });
      await queryClient.invalidateQueries({ queryKey: ["employer"] });
      setEmployerType(type);
      setOk(true);
      await wait(SUCCESS_MS);
      // A job started on /post-a-job before sign-in continues on its final step.
      if (returnPath) await navigate({ href: returnPath });
      else if (hasGuestDraft()) await navigate({ to: "/employer/jobs/new", search: { from: "guest" } });
      else await navigate({ to: "/employer" });
    } catch (e2) {
      setFormErr(friendlyError(e2));
      setBusy(false);
    }
  };

  return (
    <AuthLayout step={3} active="employer">
      <SuccessOverlay show={ok} label="Company saved" />
      <h1 className="text-2xl font-bold text-ink">Set up your company</h1>
      <p className="mt-1 text-muted-foreground">Just the basics. You can add a logo and more later.</p>
      <form onSubmit={submit} noValidate className="mt-8 space-y-4">
        {formErr ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formErr}</p> : null}
        <AuthField id="name" label="Company name" placeholder="Your company name" value={f.name}
          onChange={(v) => setF({ ...f, name: v.slice(0, 120) })} error={err.name} />
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink">Who are you hiring for?</legend>
          <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
            {([["company", "My own company"], ["agency", "Clients (recruiting agency)"]] as const).map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={type === v} onClick={() => setType(v)}
                className={cn("rounded-lg border px-3 py-2.5 text-left text-sm font-medium",
                  type === v ? "border-primary bg-primary/5 text-ink" : "border-border text-muted-foreground")}>{l}</button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <AuthField id="city" label="City" placeholder="Lakewood" value={f.city}
            onChange={(v) => setF({ ...f, city: v.slice(0, 80) })} error={err.city} />
          <AuthField id="state" label="State" placeholder="NJ" value={f.state}
            onChange={(v) => setF({ ...f, state: v.slice(0, 40) })} error={err.state} />
        </div>
        <Button type="submit" size="lg" className="h-11 w-full" disabled={session.suspended} loading={busy} loadingText="Saving…">
          Continue
        </Button>
      </form>
    </AuthLayout>
  );
}
