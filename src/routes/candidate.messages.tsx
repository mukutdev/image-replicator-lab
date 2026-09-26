import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, MessageSquare, Send } from "lucide-react";
import { CompanyLogo, EmptyState } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { candidateConversations, type CandidateConversation } from "@/mocks";

export const Route = createFileRoute("/candidate/messages")({
  head: () => pageHead("Messages", "Talk with employers about the jobs you applied to."),
  component: MessagesPage,
});

function MessagesPage() {
  const [convs, setConvs] = useState(candidateConversations);
  const [activeId, setActiveId] = useState<string | null>(convs[0]?.id ?? null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const active = convs.find((c) => c.id === activeId);

  const open = (id: string) => {
    setActiveId(id);
    setMobileOpen(true);
    setConvs((cs) => cs.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
  };

  const send = (text: string) => {
    if (!active) return;
    setConvs((cs) => cs.map((c) => (c.id === active.id ? { ...c, last_time: "Now", messages: [...c.messages, { id: String(Date.now()), from: "me", body: text, time: "Now" }] } : c)));
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-10rem)] max-w-6xl overflow-hidden rounded-xl border border-border bg-surface lg:h-[calc(100dvh-8rem)]">
      <aside className={cn("w-full shrink-0 border-r border-border md:block md:w-80", mobileOpen && "hidden")}>
        <div className="border-b border-border px-4 py-4"><h1 className="text-lg font-semibold text-ink">Messages</h1></div>
        <ul className="divide-y divide-border overflow-y-auto">
          {convs.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => open(c.id)} className={cn("flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-background", c.id === activeId && "bg-primary/5")}>
                <CompanyLogo id={c.company_id} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-ink">{c.company_name}</p>
                    <span className="shrink-0 text-xs text-muted-foreground">{c.last_time}</span>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{c.job_title}</p>
                  <p className={cn("truncate text-sm", c.unread ? "font-medium text-ink" : "text-muted-foreground")}>{c.messages.at(-1)?.body}</p>
                </div>
                {c.unread ? <span className="nums mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">{c.unread}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className={cn("min-w-0 flex-1 flex-col md:flex", mobileOpen ? "flex" : "hidden")}>
        {active ? <Thread conv={active} onBack={() => setMobileOpen(false)} onSend={send} /> : <EmptyState icon={MessageSquare} title="Pick a conversation" className="m-auto" />}
      </section>
    </div>
  );
}

function Thread({ conv, onBack, onSend }: { conv: CandidateConversation; onBack: () => void; onSend: (t: string) => void }) {
  const [text, setText] = useState("");
  return (
    <>
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <button type="button" aria-label="Back to conversations" onClick={onBack} className="rounded-md p-1 text-muted-foreground hover:bg-muted md:hidden"><ArrowLeft className="size-5" /></button>
        <CompanyLogo id={conv.company_id} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{conv.company_name}</p>
          <p className="truncate text-xs text-muted-foreground">{conv.contact} · {conv.job_title}</p>
        </div>
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto bg-background p-4">
        {conv.messages.map((m) => (
          <div key={m.id} className={cn("flex", m.from === "me" ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[80%] rounded-2xl px-4 py-2.5 text-sm", m.from === "me" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border border-border bg-surface text-foreground")}>
              <p>{m.body}</p>
              <p className={cn("mt-1 text-[11px]", m.from === "me" ? "text-primary-foreground/70" : "text-muted-foreground")}>{m.time}</p>
            </div>
          </div>
        ))}
      </div>
      <form
        className="flex gap-2 border-t border-border p-3"
        onSubmit={(e) => { e.preventDefault(); const t = text.trim().slice(0, 2000); if (t) { onSend(t); setText(""); } }}
      >
        <Input value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Write a message…" aria-label="Message" />
        <Button type="submit" size="icon" aria-label="Send" disabled={!text.trim()}><Send className="size-4" /></Button>
      </form>
    </>
  );
}
