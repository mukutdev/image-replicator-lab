import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/site-analytics";
import { Link, useNavigate } from "@tanstack/react-router";
import { LifeBuoy, MessageCircle, RotateCcw, Send, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { useFeatureStrict } from "@/lib/feature-switches";
import { aiSearchErrorMessage } from "@/lib/matching";
import { whatsappChatLink } from "@/config/contact";
import { formatSalary, jobLocationName, postedAgo } from "@/lib/public-jobs";
import type { PostType, SalaryPeriod } from "@/lib/db/types";
import { hasStickyApplyBar, useAvoidedOnScreen, whatsAppHiddenOn } from "./WhatsAppChatButton";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { cn } from "@/lib/utils";

/** "Ask JobsAnytime" chat (public pages), v2 Dec 26: every answer is an approved answer from the server (editable at
 *  /admin/assistant) with one link and live job cards; anything else hands off to a person (Help / WhatsApp).
 *  Shown only when the chat_assistant switch is ON. The conversation is kept for this browser tab (sessionStorage). */
type Job = {
  title: string; slug: string; company: string | null; city: string | null; state: string | null;
  salary_min: number | null; salary_max: number | null; salary_period: string | null; hide_salary: boolean; published_at: string | null; featured: boolean;
};
type Msg = { role: "user" | "assistant"; content: string; jobs?: Job[]; link?: { to: string; label: string } | null; links?: { to: string; label: string }[]; handoff?: boolean };
type Saved = { msgs: Msg[]; left: number | null; limited: boolean };
const STORE = "ja-assistant-v2";
const GREETING = "Hi! I can help with finding a job, applying, resumes, job alerts, posting a job, and plans.";
const SUGGESTIONS = ["How do I apply for a job?", "How much does it cost to post a job?", "Show me bookkeeping jobs"];
const FAILED = "The assistant couldn't answer. Please try again.";

function load(): Saved {
  try {
    const raw = typeof window !== "undefined" ? window.sessionStorage.getItem(STORE) : null;
    const s = raw ? (JSON.parse(raw) as Partial<Saved>) : null;
    if (s && Array.isArray(s.msgs)) return { msgs: s.msgs.slice(-30), left: typeof s.left === "number" ? s.left : null, limited: s.limited === true };
  } catch { /* storage blocked or bad JSON: start fresh */ }
  return { msgs: [], left: null, limited: false };
}
function save(s: Saved) {
  try { window.sessionStorage.setItem(STORE, JSON.stringify({ ...s, msgs: s.msgs.slice(-30) })); } catch { /* ignore */ }
}

export function SiteAssistant({ pathname = "" }: { pathname?: string }) {
  const on = useFeatureStrict("chat_assistant");
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<Saved>({ msgs: [], left: null, limited: false });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ message: string; retry: boolean } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { setState(load()); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [state.msgs, busy, err, open]);
  const covered = useAvoidedOnScreen(pathname);
  if (!on || whatsAppHiddenOn(pathname)) return null;
  const wa = whatsappChatLink();
  const { msgs, left, limited } = state;
  const update = (s: Saved) => { setState(s); save(s); };

  /** Sends the conversation. A failed send keeps the question once (no repeat bubbles); Retry sends it again. */
  const ask = async (history: Msg[]) => {
    setBusy(true); setErr(null);
    try {
      const { data, error } = await supabase.functions.invoke("site-assistant", { body: { page: pathname, messages: history.map(({ role, content }) => ({ role, content })) } });
      if (error) {
        const ctx = (error as { context?: Response }).context;
        const body = ctx ? await ctx.clone().json().catch(() => null) as { error?: string; limit?: boolean } | null : null;
        if (body?.limit) { update({ msgs: [...history, { role: "assistant", content: body.error ?? "You've used today's questions.", handoff: true }], left: 0, limited: true }); return; }
        setErr({ message: body?.error ?? await aiSearchErrorMessage(error), retry: true });
        return;
      }
      const d = data as { answer?: string; jobs?: Job[]; link?: { to?: string; label?: string } | null; links?: { to?: string; label?: string }[]; handoff?: boolean; left?: number } | null;
      if (!d?.answer) { setErr({ message: FAILED, retry: true }); return; }
      const link = d.link?.to && d.link.to.startsWith("/") ? { to: d.link.to, label: d.link.label || "Open" } : null;
      const links = (Array.isArray(d.links) ? d.links : []).filter((l) => typeof l?.to === "string" && l.to.startsWith("/")).slice(0, 3).map((l) => ({ to: l.to!, label: l.label || "Open" }));
      const nextLeft = typeof d.left === "number" ? d.left : left;
      update({ msgs: [...history, { role: "assistant", content: d.answer, jobs: Array.isArray(d.jobs) ? d.jobs.slice(0, 3) : [], link, ...(links.length > 1 ? { links } : {}), handoff: d.handoff === true }], left: nextLeft, limited: nextLeft === 0 });
    } catch {
      setErr({ message: FAILED, retry: true });
    } finally { setBusy(false); }
  };
  const send = (raw: string) => {
    const content = raw.trim().slice(0, 500);
    if (!content || busy || limited) return;
    const history: Msg[] = [...msgs, { role: "user", content }];
    update({ ...state, msgs: history }); setText("");
    track("assistant_question", { page: pathname });
    void ask(history);
  };
  const retry = () => { if (!busy && msgs.length && msgs[msgs.length - 1]?.role === "user") void ask(msgs); };
  const go = (to: string) => {
    setOpen(false);
    const u = new URL(to, "https://x.local");
    void navigate({ to: u.pathname as never, search: Object.fromEntries(u.searchParams) as never });
  };

  const HelpButtons = () => (
    <div className="flex flex-wrap gap-2">
      <Button asChild size="sm" variant="outline"><Link to="/help" onClick={() => setOpen(false)}><LifeBuoy className="size-4" aria-hidden />Help & support</Link></Button>
      {wa ? <Button asChild size="sm" className="bg-wa-green text-primary-foreground hover:bg-wa-green/90"><a href={wa} target="_blank" rel="noopener noreferrer" onClick={() => track("whatsapp_clicked", { source: "assistant", page: pathname })}><WhatsAppIcon className="size-4" />Chat on WhatsApp</a></Button> : null}
    </div>
  );

  const spot = hasStickyApplyBar(pathname) ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))]" : "bottom-[calc(1rem+env(safe-area-inset-bottom))]";
  return (
    <>
      {/* Aron Dec 13 #5: on phones the button steps aside while a search box marked data-wa-avoid is on screen. */}
      {covered ? null : <button type="button" onClick={() => setOpen(true)} aria-label="Ask JobsAnytime a question"
        className={cn("fixed left-[max(1rem,env(safe-area-inset-left))] z-30 flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-card-hover transition-transform hover:scale-105 lg:bottom-5 lg:left-5 lg:h-11", spot)}>
        <MessageCircle className="size-5" aria-hidden /><span>Ask JobsAnytime</span>
      </button>}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b border-border p-4 text-left">
            <SheetTitle>Ask JobsAnytime</SheetTitle>
            <SheetDescription>Quick answers about finding a job and hiring on JobsAnytime.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4" aria-live="polite">
            <Bubble role="assistant">{GREETING}</Bubble>
            {!msgs.length ? <div className="flex flex-wrap gap-2">{SUGGESTIONS.map((s) => <Button key={s} size="sm" variant="outline" className="h-auto whitespace-normal py-1.5 text-left" onClick={() => send(s)}>{s}</Button>)}</div> : null}
            {msgs.map((m, i) => (
              <div key={i} className="space-y-2">
                <Bubble role={m.role}>{m.content}</Bubble>
                {m.jobs?.length ? <ul className="space-y-2">{m.jobs.map((j) => <JobCard key={j.slug} job={j} onOpen={() => setOpen(false)} />)}</ul> : null}
                {m.links && m.links.length > 1
                  ? <div className="flex flex-wrap gap-2">{m.links.map((l, j) => <Button key={l.to} size="sm" variant={j === 0 && !m.jobs?.length ? "default" : "outline"} onClick={() => go(l.to)}>{l.label}</Button>)}</div>
                  : m.link ? <Button size="sm" variant={m.jobs?.length ? "outline" : "default"} onClick={() => go(m.link!.to)}>{m.link.label}</Button> : null}
                {m.handoff ? <HelpButtons /> : null}
              </div>
            ))}
            {busy ? <Bubble role="assistant"><span className="text-muted-foreground">Typing…</span></Bubble> : null}
            {err ? (
              <div role="alert" className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                <p>{err.message}</p>
                <div className="flex flex-wrap gap-2">
                  {err.retry ? <Button size="sm" variant="outline" onClick={retry} disabled={busy}><RotateCcw className="size-4" aria-hidden />Try again</Button> : null}
                </div>
                <HelpButtons />
              </div>
            ) : null}
            <div ref={end} />
          </div>
          {limited ? (
            <div className="space-y-2 border-t border-border p-3">
              <p className="text-sm text-muted-foreground">You've used today's questions. Our team is happy to help:</p>
              <HelpButtons />
            </div>
          ) : (
            <form className="flex items-end gap-2 border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
              <Textarea aria-label="Your question" rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question…" className="min-h-11 resize-none"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} />
              <Button type="submit" size="icon" className="size-11 shrink-0" disabled={!text.trim() || busy} aria-label="Send"><Send className="size-4" /></Button>
            </form>
          )}
          <p className="px-3 pb-3 text-center text-[11px] text-muted-foreground">
            {typeof left === "number" && !limited ? `${left} question${left === 1 ? "" : "s"} left today · ` : ""}Don't share personal details here.
          </p>
        </SheetContent>
      </Sheet>
    </>
  );
}

function JobCard({ job: j, onOpen }: { job: Job; onOpen: () => void }) {
  const salary = j.hide_salary ? null : formatSalary({ salary_min: j.salary_min, salary_max: j.salary_max, salary_period: (j.salary_period ?? null) as SalaryPeriod | null, hide_salary: false, post_type: "free" as PostType });
  const where = jobLocationName({ city: j.city, state: j.state });
  return (
    <li><Link to="/jobs/$slug" params={{ slug: j.slug }} onClick={onOpen} className="block rounded-lg border border-border bg-surface px-3 py-2 text-sm hover:border-primary/40">
      <span className="flex items-center gap-1 font-medium text-ink">{j.featured ? <Star className="size-3.5 shrink-0 fill-featured text-featured" aria-hidden /> : null}{j.title}</span>
      {j.company ? <span className="block text-xs text-ink/80">{j.company}</span> : null}
      <span className="block text-xs text-muted-foreground">{[where, salary, postedAgo(j.published_at)].filter(Boolean).join(" · ")}</span>
    </Link></li>
  );
}

function Bubble({ role, children }: { role: Msg["role"]; children: React.ReactNode }) {
  return <div className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed", role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted text-ink")}>{children}</div>;
}
