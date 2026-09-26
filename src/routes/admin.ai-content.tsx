import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Flag, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus } from "@/components/jobsanytime/AdminTable";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { aiContent, type AiItem } from "@/mocks";

export const Route = createFileRoute("/admin/ai-content")({
  head: () => pageHead("Admin · AI content", "Review AI-generated job posts and resumes."),
  component: AiPage,
});

const tabs = ["All", "Job post", "Resume"] as const;

function AiPage() {
  const [items, setItems] = useState(aiContent);
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const set = (id: string, status: AiItem["status"]) => { setItems((xs) => xs.map((x) => (x.id === id ? { ...x, status } : x))); toast.success(status === "approved" ? "Approved" : "Flagged for review"); };
  const list = items.filter((i) => tab === "All" || i.type === tab);

  return (
    <div className="space-y-4">
      <PageHeader title="AI content" description={`${items.filter((i) => i.status === "pending").length} waiting for review`} />
      <div className="flex gap-1 border-b border-border">
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium", tab === t ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-ink")}>{t === "All" ? "All" : `${t}s`}</button>
        ))}
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
        {list.map((i) => (
          <li key={i.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-start">
            <Sparkles className="hidden size-5 shrink-0 text-primary md:block" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{i.type}</span>
                <AdminStatus s={i.status} />
              </div>
              <p className="mt-1 font-medium text-ink">{i.title}</p>
              <p className="text-xs text-muted-foreground">{i.owner} · {i.created}</p>
              <p className="mt-2 line-clamp-2 text-sm text-foreground">{i.excerpt}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" variant="outline" className="h-8" disabled={i.status === "approved"} onClick={() => set(i.id, "approved")}><Check className="size-4" />Approve</Button>
              <Button size="sm" variant="outline" className="h-8 text-destructive" disabled={i.status === "flagged"} onClick={() => set(i.id, "flagged")}><Flag className="size-4" />Flag</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
