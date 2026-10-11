import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, EyeOff, Flag, ShieldBan, X } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader } from "@/components/jobsanytime";
import { AdminStatus } from "@/components/jobsanytime/AdminTable";
import { ReasonDialog, type ReasonRequest } from "@/components/jobsanytime/ReasonDialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { logAction } from "@/lib/audit-log";
import { pageHead } from "@/lib/seo";
import { flaggedConversations, type FlaggedConversation } from "@/mocks";

export const Route = createFileRoute("/admin/messages")({
  head: () => pageHead("Admin · Message moderation", "Review flagged conversations between candidates and employers."),
  component: MessagesModeration,
});

function MessagesModeration() {
  const [convs, setConvs] = useState(flaggedConversations);
  const [activeId, setActiveId] = useState(convs[0]?.id ?? "");
  const [mobile, setMobile] = useState(false);
  const [req, setReq] = useState<ReasonRequest | null>(null);
  const active = convs.find((c) => c.id === activeId);
  const patch = (id: string, p: Partial<FlaggedConversation>) => setConvs((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));

  const hide = (c: FlaggedConversation) => setReq({
    title: "Hide flagged message", description: "Both people will see “Message hidden by JobsAnytime”.", confirmLabel: "Hide message",
    onConfirm: (reason) => { patch(c.id, { status: "actioned", messages: c.messages.map((m) => (m.flagged ? { ...m, hidden: true } : m)) }); logAction("Hide message", "Message", `Message from ${c.sender}`, reason); toast.success("Message hidden"); },
  });
  const suspend = (c: FlaggedConversation) => setReq({
    title: `Suspend ${c.sender}`, confirmLabel: "Suspend", withDuration: true, destructive: true,
    onConfirm: (reason, d) => { patch(c.id, { status: "actioned" }); logAction("Suspend", "User", c.sender, `${reason} · ${d}`); toast.success(`${c.sender} suspended`); },
  });
  const dismiss = (c: FlaggedConversation) => { patch(c.id, { status: "dismissed" }); logAction("Dismiss flag", "Message", c.between); toast.success("Flag dismissed"); };

  return (
    <div className="space-y-4">
      <PageHeader title="Messages" description="Flagged conversations. Read-only: admins can't send messages here." />
      <div className="flex h-[calc(100dvh-14rem)] min-h-[480px] overflow-hidden rounded-xl border border-border bg-surface">
        <aside className={cn("w-full shrink-0 overflow-y-auto border-r border-border md:block md:w-80", mobile && "hidden")}>
          <ul className="divide-y divide-border">
            {convs.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => { setActiveId(c.id); setMobile(true); }} className={cn("w-full px-4 py-3 text-left hover:bg-background", c.id === activeId && "bg-primary/5")}>
                  <div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-semibold text-ink">{c.between}</p><AdminStatus s={c.status} /></div>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground"><Flag className="size-3" />{c.reason} · {c.flagged_at}</p>
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className={cn("min-w-0 flex-1 flex-col md:flex", mobile ? "flex" : "hidden")}>
          {active ? (
            <>
              <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
                <button type="button" aria-label="Back" onClick={() => setMobile(false)} className="rounded-md p-1 text-muted-foreground hover:bg-muted md:hidden"><ArrowLeft className="size-5" /></button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{active.between}</p>
                  <p className="truncate text-xs text-muted-foreground">{active.job} · Flagged for {active.reason.toLowerCase()}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" className="h-8" onClick={() => dismiss(active)}><X className="size-3.5" />Dismiss flag</Button>
                  <Button size="sm" variant="outline" className="h-8" onClick={() => hide(active)}><EyeOff className="size-3.5" />Hide message</Button>
                  <Button size="sm" variant="outline" className="h-8 text-destructive" onClick={() => suspend(active)}><ShieldBan className="size-3.5" />Suspend sender</Button>
                </div>
              </header>
              <div className="flex-1 space-y-3 overflow-y-auto bg-background p-4">
                {active.messages.map((m) => {
                  const fromSender = m.from === active.sender;
                  return (
                    <div key={m.id} className={cn("flex", fromSender ? "justify-start" : "justify-end")}>
                      <div className={cn("max-w-[80%] rounded-2xl border px-4 py-2.5 text-sm", m.flagged ? "border-destructive/40 bg-destructive/5" : "border-border bg-surface")}>
                        <p className="text-[11px] font-semibold text-muted-foreground">{m.from}</p>
                        <p className={cn("text-foreground", m.hidden && "italic text-muted-foreground")}>{m.hidden ? "Message hidden by JobsAnytime" : m.body}</p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">{m.time}{m.flagged ? <><span>·</span><Flag className="size-3 text-destructive" />Flagged</> : null}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="border-t border-border px-4 py-2.5 text-center text-xs text-muted-foreground">Read-only view</p>
            </>
          ) : <EmptyState icon={Flag} title="No flagged conversations" className="m-auto" />}
        </section>
      </div>
      <ReasonDialog request={req} onClose={() => setReq(null)} />
    </div>
  );
}
