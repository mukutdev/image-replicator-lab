import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BellOff, Link2Off } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { unsubscribeJobAlert } from "@/lib/db/alerts";
import { friendlyError } from "@/lib/db/errors";

export const Route = createFileRoute("/alerts/unsubscribe")({
  head: () => pageHead("Unsubscribe from job alerts", "Stop a JobsAnytime email alert."),
  validateSearch: (s: { token?: unknown }) => ({ token: typeof s.token === "string" ? s.token : "" }),
  component: UnsubscribePage,
});

type State = { phase: "loading" } | { phase: "ok"; label: string } | { phase: "invalid" } | { phase: "error"; message: string };

function UnsubscribePage() {
  const { token } = Route.useSearch();
  const [state, setState] = useState<State>({ phase: "loading" });

  useEffect(() => {
    if (!token) {
      setState({ phase: "invalid" });
      return;
    }
    let cancelled = false;
    unsubscribeJobAlert(token)
      .then((res) => {
        if (cancelled) return;
        setState(res.ok ? { phase: "ok", label: res.label ?? "this alert" } : { phase: "invalid" });
      })
      .catch((err) => { if (!cancelled) setState({ phase: "error", message: friendlyError(err) }); });
    return () => { cancelled = true; };
  }, [token]);

  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center sm:py-28">
      {state.phase === "loading" ? (
        <p className="text-muted-foreground">Unsubscribing…</p>
      ) : state.phase === "ok" ? (
        <>
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted"><BellOff className="size-7 text-muted-foreground" aria-hidden /></span>
          <h1 className="mt-5 text-2xl font-bold text-ink">You're unsubscribed from {state.label}.</h1>
          <p className="mt-2 text-muted-foreground">
            Changed your mind?{" "}
            <Link to="/jobs" className="font-semibold text-primary hover:text-primary-hover">Create a new alert</Link>
          </p>
        </>
      ) : (
        <>
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted"><Link2Off className="size-7 text-muted-foreground" aria-hidden /></span>
          <h1 className="mt-5 text-2xl font-bold text-ink">
            {state.phase === "invalid" ? "This link is invalid or was already used." : "Something went wrong"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {state.phase === "error" ? state.message : "You may have already unsubscribed from this alert."}
          </p>
          <Button asChild size="lg" variant="outline" className="mt-6">
            <Link to="/jobs">Browse jobs</Link>
          </Button>
        </>
      )}
    </div>
  );
}
