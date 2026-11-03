import { Link, useLocation } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { SHOW_UPCOMING } from "@/config/features";
import { Clock } from "lucide-react";

export function ComingSoon({ name, description }: { name: string; description: string }) {
  const { pathname } = useLocation();
  const dashboard = pathname.startsWith("/admin") ? "/admin" : pathname.startsWith("/employer") ? "/employer" : "/candidate";
  if (!SHOW_UPCOMING) return <section className="mx-auto max-w-2xl py-10 sm:py-16"><h1 className="text-2xl font-bold text-ink">This page isn't available yet</h1><Button asChild variant="outline" className="mt-5"><Link to={dashboard}>Back to dashboard</Link></Button></section>;
  return (
    <section className="mx-auto max-w-2xl py-10 sm:py-16">
      <Clock className="size-8 text-primary" aria-hidden />
      <p className="mt-5 text-sm font-medium text-muted-foreground">{name}</p>
      <h1 className="mt-2 text-2xl font-bold text-ink">Coming in the next update</h1>
      <p className="mt-3 text-base text-muted-foreground">{description}</p>
    </section>
  );
}