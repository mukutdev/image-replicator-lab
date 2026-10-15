import { useState, type ReactNode } from "react";
import { ArrowLeft, MessageSquare, Send } from "lucide-react";
import { EmptyState } from "./EmptyState";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface InboxMessage {
  id: string;
  mine: boolean;
  body: string;
  time: string;
}

export interface InboxConversation {
  id: string;
  name: string;
  subtitle: string;
  detail?: string | undefined;
  avatar: ReactNode;
  unread: number;
  last_time: string;
  messages: InboxMessage[];
  status?: string | undefined;
}

/** Shared two-pane inbox used by candidate and employer messages. */
export function MessagesInbox({
  initial,
  statusOptions,
  initialActiveId,
  initialDraft,
  onStatusChange,
}: {
  onStatusChange?: ((id: string, status: string) => void) | undefined;
  initial: InboxConversation[];
  statusOptions?: string[] | undefined;
  initialActiveId?: string | undefined;
  initialDraft?: string | undefined;
}) {
  const [convs, setConvs] = useState(initial);
  const [activeId, setActiveId] = useState<string | null>(initialActiveId ?? initial[0]?.id ?? null);
  const [mobileOpen, setMobileOpen] = useState(!!initialActiveId);
  const [draftFor] = useState(initialActiveId);
  const setStatus = (id: string, status: string) => { setConvs((cs) => cs.map((c) => (c.id === id ? { ...c, status } : c))); onStatusChange?.(id, status); };
  const active = convs.find((c) => c.id === activeId);

  const open = (id: string) => {
    setActiveId(id);
    setMobileOpen(true);
    setConvs((cs) => cs.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
  };

  const send = (text: string) => {
    if (!active) return;
    setConvs((cs) =>
      cs.map((c) =>
        c.id === active.id
          ? { ...c, last_time: "Now", messages: [...c.messages, { id: String(Date.now()), mine: true, body: text, time: "Now" }] }
          : c,
      ),
    );
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-10rem)] max-w-6xl overflow-hidden rounded-xl border border-border bg-surface lg:h-[calc(100dvh-8rem)]">
      <aside className={cn("w-full shrink-0 border-r border-border md:block md:w-80", mobileOpen && "hidden")}>
        <div className="border-b border-border px-4 py-4">
          <h1 className="text-lg font-semibold text-ink">Messages</h1>
        </div>
        <ul className="divide-y divide-border overflow-y-auto">
          {convs.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => open(c.id)}
                className={cn("flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-background", c.id === activeId && "bg-primary/5")}
              >
                {c.avatar}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-ink">{c.name}</p>
                    <span className="shrink-0 text-xs text-muted-foreground">{c.last_time}</span>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{c.subtitle}</p>
                  <p className={cn("truncate text-sm", c.unread ? "font-medium text-ink" : "text-muted-foreground")}>{c.messages.at(-1)?.body}</p>
                </div>
                {c.unread ? (
                  <span className="nums mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">{c.unread}</span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className={cn("min-w-0 flex-1 flex-col md:flex", mobileOpen ? "flex" : "hidden")}>
        {active ? (
          <Thread key={active.id} conv={active} onBack={() => setMobileOpen(false)} onSend={send} statusOptions={statusOptions} onStatus={(v) => setStatus(active.id, v)} draft={active.id === draftFor ? initialDraft : undefined} />
        ) : (
          <EmptyState icon={MessageSquare} title="Pick a conversation" className="m-auto" />
        )}
      </section>
    </div>
  );
}

function Thread({
  conv, onBack, onSend, statusOptions, onStatus, draft,
}: {
  conv: InboxConversation; onBack: () => void; onSend: (t: string) => void;
  statusOptions?: string[] | undefined; onStatus: (v: string) => void; draft?: string | undefined;
}) {
  const [text, setText] = useState(draft ?? "");
  return (
    <>
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <button type="button" aria-label="Back to conversations" onClick={onBack} className="rounded-md p-1 text-muted-foreground hover:bg-muted md:hidden">
          <ArrowLeft className="size-5" />
        </button>
        {conv.avatar}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{conv.name}</p>
          <p className="truncate text-xs text-muted-foreground">{conv.detail ?? conv.subtitle}</p>
        </div>
        {statusOptions?.length ? (
          <Select value={conv.status ?? statusOptions[0]!} onValueChange={onStatus}>
            <SelectTrigger className="ml-auto h-9 w-36 shrink-0" aria-label="Candidate status">
              <SelectValue>{conv.status ?? statusOptions[0]}</SelectValue>
            </SelectTrigger>
            <SelectContent>{statusOptions.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
          </Select>
        ) : null}
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto bg-background p-4">
        {conv.messages.map((m) => (
          <div key={m.id} className={cn("flex", m.mine ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm",
                m.mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border border-border bg-surface text-foreground",
              )}
            >
              <p>{m.body}</p>
              <p className={cn("mt-1 text-[11px]", m.mine ? "text-primary-foreground/70" : "text-muted-foreground")}>{m.time}</p>
            </div>
          </div>
        ))}
      </div>
      <form
        className="flex items-end gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const t = text.trim().slice(0, 2000);
          if (t) {
            onSend(t);
            setText("");
          }
        }}
      >
        <Textarea rows={draft ? 3 : 1} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Write a message…" aria-label="Message" className="min-h-10 resize-none" />
        <Button type="submit" size="icon" aria-label="Send" disabled={!text.trim()}>
          <Send className="size-4" />
        </Button>
      </form>
    </>
  );
}
