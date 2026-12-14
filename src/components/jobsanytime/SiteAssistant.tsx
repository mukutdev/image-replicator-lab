import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/site-analytics";
import { HelpArticleHits } from "@/components/jobsanytime/HelpSuggestions";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Send, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { featureSwitchesQuery } from "@/lib/feature-switches";
import { aiSearchErrorMessage } from "@/lib/matching";
import { hasStickyApplyBar, useAvoidedOnScreen, whatsAppHiddenOn } from "./WhatsAppChatButton";
import { cn } from "@/lib/utils";

/** B10 "Ask JobsAnytime" chat (public pages). Only when the chat_assistant switch is ON (stays hidden while loading). Conversation lives in page memory only. */
type Job = { title: string; slug: string; city: string | null; state: string | null; featured: boolean };
type Msg = { role: "user" | "assistant"; content: string; jobs?: Job[]; link?: boolean; articles?: { slug: string; title: string }[] };
const GREETING = "Hi! Ask me anything about JobsAnytime: finding a job, applying, posting a job or prices.";
const SUGGESTIONS = ["How do I apply for a job?", "How much does it cost to post a job?", "Show me bookkeeping jobs"];

export function SiteAssistant({ pathname = "" }: { pathname?: string }) {
  const q = useQuery(featureSwitchesQuery());
  const on = q.data?.find((s) => s.key === "chat_assistant")?.enabled === true;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);
  const covered = useAvoidedOnScreen(pathname);
  if (!on || whatsAppHiddenOn(pathname)) return null;

  const send = async (raw: string) => {
    const content = raw.trim().slice(0, 500);
    if (!content || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content }];
    setMsgs(next); setText(""); setBusy(true); setErr(null);
    track("assistant_question", { page: pathname });
    try {
      const { data, error } = await supabase.functions.invoke("site-assistant", { body: { messages: next.map(({ role, content: c }) => ({ role, content: c })) } });
      if (error) throw new Error(await aiSearchErrorMessage(error));
      const d = data as { answer?: string; jobs?: Job[]; link?: { to?: string } | null; articles?: { slug: string; title: string }[]; error?: string } | null;
      if (!d?.answer) throw new Error(d?.error ?? "The assistant couldn't answer. Please try again.");
      setMsgs([...next, { role: "assistant", content: d.answer, jobs: Array.isArray(d.jobs) ? d.jobs.slice(0, 3) : [], link: d.link?.to === "/post-a-job", articles: Array.isArray(d.articles) ? d.articles.slice(0, 1) : [] }]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The assistant couldn't answer. Please try again.");
    } finally { setBusy(false); }
  };

  const spot = hasStickyApplyBar(pathname) ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))]" : "bottom-[calc(1rem+env(safe-area-inset-bottom))]";
  return (
    <>
      {/* Aron Dec 13 #5: on phones the button covered the left end of the homepage Search button, so it steps aside
          (like the WhatsApp bubble) while a search box marked data-wa-avoid is on screen. */}
      {covered ? null : <button type="button" onClick={() => setOpen(true)} aria-label="Ask JobsAnytime a question"
        className={cn("fixed left-[max(1rem,env(safe-area-inset-left))] z-30 flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-card-hover transition-transform hover:scale-105 lg:bottom-5 lg:left-5 lg:h-11", spot)}>
        <MessageCircle className="size-5" aria-hidden /><span className="hidden sm:inline">Ask JobsAnytime</span>
      </button>}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b border-border p-4 text-left">
            <SheetTitle>Ask JobsAnytime</SheetTitle>
            <SheetDescription>Quick answers about the site. For your account, use the Help page.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            <Bubble role="assistant">{GREETING}</Bubble>
            {!msgs.length ? <div className="flex flex-wrap gap-2">{SUGGESTIONS.map((s) => <Button key={s} size="sm" variant="outline" className="h-auto whitespace-normal py-1.5 text-left" onClick={() => void send(s)}>{s}</Button>)}</div> : null}
            {msgs.map((m, i) => (
              <div key={i} className="space-y-2">
                <Bubble role={m.role}>{m.content}</Bubble>
                {m.jobs?.length ? <ul className="space-y-2">{m.jobs.map((j) => (
                  <li key={j.slug}><Link to="/jobs/$slug" params={{ slug: j.slug }} onClick={() => setOpen(false)} className="block rounded-lg border border-border bg-surface px-3 py-2 text-sm hover:border-primary/40">
                    <span className="flex items-center gap-1 font-medium text-ink">{j.featured ? <Star className="size-3.5 fill-featured text-featured" aria-hidden /> : null}{j.title}</span>
                    {j.city || j.state ? <span className="block text-xs text-muted-foreground">{[j.city, j.state].filter(Boolean).join(", ")}</span> : null}
                  </Link></li>
                ))}</ul> : null}
                {m.articles?.length ? <p className="text-xs text-muted-foreground">Read more: {m.articles.map((a, k) => <span key={a.slug}>{k ? " · " : ""}<Link to="/help/$slug" params={{ slug: a.slug }} onClick={() => setOpen(false)} className="font-medium text-primary hover:underline">{a.title}</Link></span>)}</p> : null}
                {m.link ? <Button asChild size="sm"><Link to="/post-a-job" onClick={() => setOpen(false)}>See posting options</Link></Button> : null}
              </div>
            ))}
            {busy ? <Bubble role="assistant"><span className="text-muted-foreground">Typing…</span></Bubble> : null}
            {err ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{err}</p> : null}
            <div ref={end} />
          </div>
          {/* E45: matching help articles while typing */}
          <HelpArticleHits text={text} limit={3} compact onOpen={() => setOpen(false)} className="max-h-48 overflow-y-auto border-t border-border px-3 pt-3" />
          <form className="flex items-end gap-2 border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
            <Textarea aria-label="Your question" rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question…" className="min-h-11 resize-none"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text); } }} />
            <Button type="submit" size="icon" className="size-11 shrink-0" disabled={!text.trim() || busy} aria-label="Send"><Send className="size-4" /></Button>
          </form>
          <p className="px-3 pb-3 text-center text-[11px] text-muted-foreground">Answers can be wrong. Don't share personal details here.</p>
        </SheetContent>
      </Sheet>
    </>
  );
}

function Bubble({ role, children }: { role: Msg["role"]; children: React.ReactNode }) {
  return <div className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed", role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted text-ink")}>{children}</div>;
}
