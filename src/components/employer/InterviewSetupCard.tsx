import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { MessageSquare } from "lucide-react";

export function InterviewSetupCard({ jobId }: { jobId: string }) {
  return <section className="rounded-lg border border-border bg-surface p-5 print:hidden">
    <h2 className="flex items-center gap-2 font-semibold text-ink"><MessageSquare className="size-4 text-primary" />Add candidate screening (optional)</h2>
    <Button asChild variant="outline" size="sm" className="mt-3"><Link to="/employer/prescreening/$jobId" params={{ jobId }}>Set up candidate screening</Link></Button>
  </section>;
}