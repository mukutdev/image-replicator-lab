import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { BellOff, Link2Off } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/AuthProvider";
import { pageHead } from "@/lib/seo";
import { createWeeklyUnsubscriber } from "@/lib/weekly-email";

export const Route = createFileRoute("/weekly-email/unsubscribe")({
  validateSearch: (search: { token?: unknown }) => ({ token: typeof search.token === "string" ? search.token : "" }),
  head: () => ({
    meta: [...pageHead("Weekly jobs email unsubscribe", "Manage your JobsAnytime weekly jobs email subscription.").meta,
      { name: "robots", content: "noindex, nofollow" }],
  }),
  component: WeeklyUnsubscribePage,
});

type Result = { token: string; ok: boolean; error?: string };

function WeeklyUnsubscribePage() {
  const { token } = Route.useSearch();
  const { data: session } = useAuth();
  const unsubscribe = useRef(createWeeklyUnsubscriber());
  const [result, setResult] = useState<Result | null>(null);
  const settings = session?.roles.includes("employer") ? "/employer/settings" : "/candidate/settings";

  useEffect(() => {
    let active = true;
    unsubscribe.current(token).then(
      ({ ok }) => { if (active) setResult({ token, ok }); },
      (error: unknown) => { if (active) setResult({ token, ok: false, error: error instanceof Error ? error.message : "Couldn't unsubscribe. Please try again later." }); },
    );
    return () => { active = false; };
  }, [token]);

  const current = result?.token === token ? result : null;
  return (
    <main id="main-content" className="mx-auto max-w-lg px-4 py-20 text-center sm:py-28" aria-live="polite">
      {!current ? <p className="text-muted-foreground">Unsubscribing…</p> : (
        <>
          <span className="mx-auto flex size-14 items-center justify-center rounded-lg bg-muted">
            {current.ok ? <BellOff className="size-7 text-muted-foreground" aria-hidden /> : <Link2Off className="size-7 text-muted-foreground" aria-hidden />}
          </span>
          <h1 className="mt-5 text-2xl font-bold text-foreground">
            {current.error ? "Couldn't unsubscribe." : current.ok ? "You're unsubscribed from the weekly jobs email." : "This link isn't valid anymore."}
          </h1>
          {current.ok ? <p className="mt-2 text-sm text-muted-foreground">Changed your mind? Sign in and turn it back on in Settings.</p> : null}
          {current.error ? <p role="alert" className="mt-2 text-sm text-destructive">{current.error}</p> : null}
          <Button asChild variant="outline" className="mt-6">
            {current.ok ? <Link to="/jobs">Browse jobs</Link> : session ? <Link to={settings}>Settings</Link> : <Link to="/login" search={{ redirect: settings }}>Settings</Link>}
          </Button>
        </>
      )}
    </main>
  );
}