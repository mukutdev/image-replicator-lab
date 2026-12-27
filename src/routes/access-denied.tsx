import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { useSessionInfo, homeFor } from "@/lib/auth";

/** Aron #61: opening an area this account can't use (e.g. /admin) explains it instead of silently redirecting. */
export const Route = createFileRoute("/access-denied")({
  head: () => ({ ...pageHead("No access", "This account can't open that page."), meta: [...pageHead("No access", "This account can't open that page.").meta, { name: "robots", content: "noindex" }] }),
  component: AccessDenied,
});

function AccessDenied() {
  const { data: session } = useSessionInfo();
  const home = session?.roles.length ? homeFor(session.roles) : "/";
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <ShieldAlert className="mx-auto size-10 text-warning-fg" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold text-ink">You don't have access to that page</h1>
      <p className="mt-2 text-muted-foreground">It's only for JobsAnytime staff. If you think this is a mistake, email support@jobsanytime.net.</p>
      <Button asChild className="mt-6"><Link to={home as never}>Go to my dashboard</Link></Button>
    </div>
  );
}
