import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function PublicRouteError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return <div role="alert" className="mx-auto max-w-xl space-y-4 px-4 py-16"><h1 className="text-2xl font-semibold">This page couldn't be loaded</h1><p className="break-words text-sm text-destructive">{error instanceof Error ? error.message : "Please try again."}</p><Button variant="outline" onClick={() => void router.invalidate()}>Retry</Button></div>;
}
export function PublicRouteNotFound() {
  return <div className="mx-auto max-w-xl space-y-4 px-4 py-16"><h1 className="text-2xl font-semibold">Page not found</h1><Button asChild variant="outline"><Link to="/jobs">Browse jobs</Link></Button></div>;
}