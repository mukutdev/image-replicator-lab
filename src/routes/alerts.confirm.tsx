import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BellRing, Link2Off } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { confirmJobAlert } from "@/lib/db/alerts";
import { friendlyError } from "@/lib/db/errors";

export const Route = createFileRoute("/alerts/confirm")({
  head: () => pageHead("Confirm your job alert", "Confirm your JobsAnytime email alert."),
  validateSearch: (s: { token?: unknown }) => ({ token: typeof s.token === "string" ? s.token : "" }),
  component: ConfirmAlertPage,
});

type State = { phase: "loading" } | { phase: "ok"; label: string; frequency: string } | { phase: "invalid" } | { phase: "error"; message: string };

function ConfirmAlertPage() {
  const { token } = Route.useSearch();
  const [state, setState] = useState<State>({ phase: "loading" });

  useEffect(() => {
    if (!token) {
      setState({ phase: "invalid" });
      return;
    }
    let cancelled = false;
    confirmJobAlert(token)
      .then((res) => {
        if (cancelled) return;
        setState(res.ok ? { phase: "ok", label: res.label ?? "your alert", frequency: res.frequency ?? "daily" } : { phase: "invalid" });
      })
      .catch((err) => { if (!cancelled) setState({ phase: "error", message: friendlyError(err) }); });
    return () => { cancelled = true; };
  }, [token]);

  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center sm:py-28">
      {state.phase === "loading" ? (
        <p className="text-muted-foreground">Confirming your alert…</p>
      ) : state.phase === "ok" ? (
        <>
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10"><BellRing className="size-7 text-primary" aria-hidden /></span>
          <h1 className="mt-5 text-2xl font-bold text-ink">You're all set!</h1>
          <p className="mt-2 text-muted-foreground">
            You'll get {state.label} {state.frequency === "instant" ? "as soon as they're posted" : "once a day"}.
          </p>
          <Button asChild size="lg" className="mt-6 bg-primary text-primary-foreground hover:bg-primary-hover">
            <Link to="/jobs">Browse jobs</Link>
          </Button>
        </>
      ) : (
        <>
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted"><Link2Off className="size-7 text-muted-foreground" aria-hidden /></span>
          <h1 className="mt-5 text-2xl font-bold text-ink">
            {state.phase === "invalid" ? "This link is invalid or was already used." : "Something went wrong"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {state.phase === "error" ? state.message : "You can create a new alert from any job page."}
          </p>
          <Button asChild size="lg" variant="outline" className="mt-6">
            <Link to="/jobs">Browse jobs</Link>
          </Button>
        </>
      )}
    </div>
  );
}
