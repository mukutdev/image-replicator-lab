import { CandidateAvatars } from "@/components/jobsanytime/CandidateAvatar";
import { ApplicantAvatar } from "@/components/employer/ApplicantAvatar";
import { applicantName } from "@/lib/applicant-name";
import { displayName } from "@/lib/display-name";
import { Fragment, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MessageSquare, MoreVertical, Send, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState } from "./EmptyState";
import { initialsOf } from "./PoolCandidateCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { TimeAgo } from "@/components/ui/time-ago";
import { setApplicationStatus } from "@/lib/db/applications";
import type { ApplicationStatus } from "@/lib/db/types";
import { EMPLOYER_STATUS_LABEL as APPLICATION_STATUS_LABEL, APPLICATION_STATUSES, statusConfirmCopy } from "@/lib/employer-jobs";
import { StatusConfirmDialog } from "@/components/employer/StatusConfirmDialog";
import {
  conversationsQuery,
  dayLabel,
  markConversationRead,
  MESSAGE_MAX,
  messagesQuery,
  newDay,
  previewText,
  sendMessage,
  setConversationBlocked,
  setConversationClosed,
  timeLabel,
  type ChatMessage,
  type Conversation,
} from "@/lib/messaging";
import { cn } from "@/lib/utils";
import { NotFitDialog } from "@/components/employer/NotFitDialog";

export type InboxSide = "employer" | "candidate";

const EMPTY_TEXT: Record<InboxSide, { title: string; description: string }> = {
  employer: { title: "No messages yet.", description: "Message applicants or candidates you find." },
  candidate: { title: "No messages yet.", description: "Employers you apply to can message you here." },
};

const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

/** Real two-pane inbox for employers and job seekers, with live updates. */
export function MessagesInbox({ side, userId, initialId }: { side: InboxSide; userId: string; initialId?: string | undefined }) {
  const qc = useQueryClient();
  const convsQ = useQuery(conversationsQuery(userId));
  const [activeId, setActiveId] = useState<string | null>(initialId ?? null);
  const [mobileOpen, setMobileOpen] = useState(!!initialId);

  // Deep links (?c=<id>) while already on the page.
  useEffect(() => {
    if (initialId) {
      setActiveId(initialId);
      setMobileOpen(true);
    }
  }, [initialId]);

  // Live inbox refresh: any conversation update (new message, read, blocked) refetches the list + badge.
  useEffect(() => {
    const channel = supabase
      .channel(`convs-${userId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversations" }, () => {
        void qc.invalidateQueries({ queryKey: ["conversations", userId] });
        void qc.invalidateQueries({ queryKey: ["unread-messages", userId] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, qc]);

  const convs = convsQ.data ?? [];
  const active = convs.find((c) => c.id === activeId) ?? null;

  const open = (id: string) => {
    setActiveId(id);
    setMobileOpen(true);
    void markConversationRead(id)
      .catch(() => undefined)
      .then(() => {
        void qc.invalidateQueries({ queryKey: ["conversations", userId] });
        void qc.invalidateQueries({ queryKey: ["unread-messages", userId] });
      });
  };

  return (
    <CandidateAvatars ids={side === "employer" ? convs.flatMap(c => c.candidate_id ? [c.candidate_id] : []) : []}>
    <div className="mx-auto flex h-[calc(100dvh-10rem)] max-w-6xl overflow-hidden rounded-xl border border-border bg-surface lg:h-[calc(100dvh-8rem)]">
      <aside data-tour={side === "employer" ? "message-list" : undefined} className={cn("w-full shrink-0 border-r border-border md:block md:w-80", mobileOpen && "hidden")}>
        <div className="border-b border-border px-4 py-4">
          <h1 className="text-lg font-semibold text-ink">Messages</h1>
        </div>
        {convsQ.isLoading ? (
          <div className="p-3"><TableSkeleton rows={4} /></div>
        ) : convsQ.isError ? (
          <p role="alert" className="p-4 text-sm text-destructive">{errText(convsQ.error)}</p>
        ) : !convs.length ? (
          <div><EmptyState icon={MessageSquare} title={EMPTY_TEXT[side].title} description={EMPTY_TEXT[side].description} className="m-4 border-0" /><Button asChild variant="outline" className="mx-4 mb-4"><Link to={side === "employer" ? "/employer/applicants" : "/jobs"}>{side === "employer" ? "View applicants" : "Browse jobs"}</Link></Button></div>
        ) : (
          <ul className="divide-y divide-border overflow-y-auto">
            {convs.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => open(c.id)}
                  className={cn("flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-background", c.id === activeId && "bg-primary/5")}
                >
                  {side === "employer" ? <ApplicantAvatar name={c.other_name} seed={c.candidate_id} /> : <Avatar className="size-10 shrink-0">
                    <AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{initialsOf(displayName(c.other_name, "Employer"))}</AvatarFallback>
                  </Avatar>}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={cn("flex min-w-0 items-center gap-1.5 text-sm text-ink", c.unread ? "font-bold" : "font-semibold")}><span className="truncate">{(side === "employer" ? applicantName(c.other_name) : displayName(c.other_name, "Employer"))}</span>{c.closed ? <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">Closed</span> : null}</p>
                      <TimeAgo iso={c.last_message_at} className="nums shrink-0 text-xs text-muted-foreground" />
                    </div>
                    {c.job_title ? <p className="truncate text-xs text-muted-foreground">{c.job_title}</p> : null}
                    <p className={cn("truncate text-sm", c.unread ? "font-medium text-ink" : "text-muted-foreground")}>{previewText(c)}</p>
                  </div>
                  {c.unread ? <span className="mt-1 size-2.5 shrink-0 rounded-full bg-primary" aria-label="Unread" /> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
      <section className={cn("min-w-0 flex-1 flex-col md:flex", mobileOpen ? "flex" : "hidden")}>
        {active ? (
          <Thread key={active.id} conv={active} side={side} userId={userId} onBack={() => setMobileOpen(false)} />
        ) : (
          convsQ.isLoading ? <TableSkeleton rows={3} /> : convsQ.isError ? <p className="m-auto text-sm text-destructive">Messages couldn't be loaded. Try again.</p> : <EmptyState icon={MessageSquare} title={convs.length ? "Pick a conversation" : "No messages yet"} className="m-auto border-0" />
        )}
      </section>
    </div>
    </CandidateAvatars>
  );
}

function Thread({ conv, side, userId, onBack }: { conv: Conversation; side: InboxSide; userId: string; onBack: () => void }) {
  const qc = useQueryClient();
  const msgsQ = useQuery(messagesQuery(conv.id));
  const [text, setText] = useState("");
  const [notFitOpen, setNotFitOpen] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState<ApplicationStatus | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messages = msgsQ.data ?? [];

  // Live messages for the open conversation.
  useEffect(() => {
    const channel = supabase
      .channel(`conv-${conv.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conv.id}` }, () => {
        void qc.invalidateQueries({ queryKey: messagesQuery(conv.id).queryKey });
        void qc.invalidateQueries({ queryKey: ["conversations", userId] });
        // Already reading this thread — mark it read right away.
        void markConversationRead(conv.id).catch(() => undefined);
      })
      // Closed / reopened (and other changes) update the open chat live.
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversations", filter: `id=eq.${conv.id}` }, () => {
        void qc.invalidateQueries({ queryKey: ["conversations", userId] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conv.id, userId, qc]);

  // Keep the latest message in view.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const send = useMutation({
    mutationFn: (body: string) => sendMessage(conv.id, body),
    onMutate: (body) => {
      const key = messagesQuery(conv.id).queryKey;
      const prev = qc.getQueryData<ChatMessage[]>(key) ?? [];
      const optimistic: ChatMessage = { id: `tmp-${Date.now()}`, sender_side: side, body, flagged: false, created_at: new Date().toISOString() };
      qc.setQueryData(key, [...prev, optimistic]);
      return { prev };
    },
    onError: (e, _body, ctx) => {
      qc.setQueryData(messagesQuery(conv.id).queryKey, ctx?.prev ?? []);
      toast.error(errText(e));
    },
    onSuccess: () => {
      toast.success("Message sent");
      void qc.invalidateQueries({ queryKey: messagesQuery(conv.id).queryKey });
      void qc.invalidateQueries({ queryKey: ["conversations", userId] });
    },
  });

  const status = useMutation({
    mutationFn: (s: ApplicationStatus) => conv.application_id ? setApplicationStatus(conv.application_id, s) : Promise.reject(new Error("This conversation is not linked to an application.")),
    onSuccess: (_d, s) => {
      toast.success(`Marked as ${APPLICATION_STATUS_LABEL[s]}`);
      void qc.invalidateQueries({ queryKey: ["employer"] });
      void qc.invalidateQueries({ queryKey: ["conversations", userId] });
    },
    onError: (e) => toast.error(errText(e)),
  });

  const block = useMutation({
    mutationFn: (blocked: boolean) => setConversationBlocked(conv.id, blocked),
    onSuccess: (_d, blocked) => {
      toast.success(blocked ? "Employer blocked" : "Employer unblocked");
      void qc.invalidateQueries({ queryKey: ["conversations", userId] });
    },
    onError: (e) => toast.error(errText(e)),
  });

  const close = useMutation({
    mutationFn: (closed: boolean) => setConversationClosed(conv.id, closed),
    onSuccess: (_d, closed) => {
      toast.success(closed ? "Conversation closed" : "Conversation reopened");
      void qc.invalidateQueries({ queryKey: ["conversations", userId] });
    },
    onError: (e) => toast.error(errText(e)),
  });
  const seekerLocked = side === "candidate" && (conv.closed || !conv.can_reply);

  const submit = () => {
    const t = text.trim().slice(0, MESSAGE_MAX);
    if (!t || send.isPending || conv.blocked || seekerLocked) return;
    send.mutate(t);
    setText("");
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const nearLimit = text.length >= MESSAGE_MAX - 200;
  const appStatus = APPLICATION_STATUSES.includes(conv.application_status as ApplicationStatus) ? (conv.application_status as ApplicationStatus) : undefined;

  return (
    <>
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <button type="button" aria-label="Back to conversations" onClick={onBack} className="rounded-md p-1 text-muted-foreground hover:bg-muted md:hidden">
          <ArrowLeft className="size-5" />
        </button>
        {side === "employer" ? <ApplicantAvatar name={conv.other_name} seed={conv.candidate_id} /> : <Avatar className="size-10 shrink-0">
          <AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{initialsOf(displayName(conv.other_name, "Employer"))}</AvatarFallback>
        </Avatar>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{(side === "employer" ? applicantName(conv.other_name) : displayName(conv.other_name, "Employer"))}</p>
          <p className="truncate text-xs text-muted-foreground">
            {conv.other_subtitle ? `${conv.other_subtitle} · ` : ""}
            {side === "employer" && conv.job_id ? (
              <Link
                to="/employer/applicants"
                search={{ job: conv.job_id, ...(conv.application_id ? { app: conv.application_id } : {}) }}
                className="font-medium text-primary hover:underline"
              >
                {conv.job_title ?? "Job"}
              </Link>
            ) : (
              (conv.job_title ?? "")
            )}
          </p>
        </div>
        {side === "employer" && conv.application_id ? (
          <Select value={appStatus ?? "applied"} onValueChange={(v) => { if (v === "not_a_fit") setNotFitOpen(true); else if (statusConfirmCopy(v as ApplicationStatus, "")) setConfirmStatus(v as ApplicationStatus); else status.mutate(v as ApplicationStatus); }} disabled={status.isPending}>
            <SelectTrigger className="h-9 w-36 shrink-0" aria-label="Application status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              {APPLICATION_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{APPLICATION_STATUS_LABEL[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {side === "employer" && !conv.closed ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Conversation options"><MoreVertical className="size-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={close.isPending} onClick={() => { if (window.confirm("Close this chat? The job seeker won't be able to message you.")) close.mutate(true); }}>
                Close conversation
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        {side === "candidate" ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Conversation options"><MoreVertical className="size-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={block.isPending} onClick={() => block.mutate(!conv.blocked)}>
                {conv.blocked ? "Unblock this employer" : "Block this employer"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </header>
      <StatusConfirmDialog request={confirmStatus ? { status: confirmStatus, name: conv.other_name || "this applicant" } : null} pending={status.isPending}
        onCancel={() => setConfirmStatus(null)} onConfirm={() => { if (confirmStatus) status.mutate(confirmStatus); setConfirmStatus(null); }} />
      <NotFitDialog applicationId={notFitOpen ? conv.application_id ?? null : null} candidateName={conv.other_name} onClose={() => setNotFitOpen(false)} />

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-background p-4">
        {msgsQ.isLoading ? (
          <TableSkeleton rows={3} />
        ) : msgsQ.isError ? (
          <p role="alert" className="text-sm text-destructive">{errText(msgsQ.error)}</p>
        ) : (
          messages.map((m, i) => {
            const mine = m.sender_side === side;
            const prev = i > 0 ? messages[i - 1] : null;
            return (
              <Fragment key={m.id}>
                {newDay(prev?.created_at ?? null, m.created_at) ? (
                  <p className="pt-2 text-center text-xs font-medium text-muted-foreground">{dayLabel(m.created_at)}</p>
                ) : null}
                <div className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm",
                      mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border border-border bg-surface text-foreground",
                    )}
                  >
                    <p className="whitespace-pre-line">{m.body}</p>
                    <p className={cn("mt-1 text-[11px]", mine ? "text-primary-foreground/70" : "text-muted-foreground")}>{timeLabel(m.created_at)}</p>
                  </div>
                  {mine && m.flagged ? (
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      <ShieldAlert className="size-3" aria-hidden />This message may contain sensitive info.
                    </p>
                  ) : null}
                </div>
              </Fragment>
            );
          })
        )}
      </div>

      <div className="border-t border-border p-3">
        {conv.blocked ? (
          <p className="rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
            {side === "employer" ? "This job seeker is not accepting messages." : "You blocked this employer. Unblock them to send messages."}
          </p>
        ) : seekerLocked ? (
          <p className="rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
            {conv.closed ? "The employer closed this conversation." : "You can reply once the employer messages you."}
          </p>
        ) : (
          <>
          {side === "employer" && conv.closed ? (
            <p className="mb-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
              You closed this chat. Send a message to reopen it.{" "}
              <button type="button" disabled={close.isPending} onClick={() => close.mutate(false)} className="font-medium text-primary hover:underline disabled:opacity-50">Reopen</button>
            </p>
          ) : null}
          <form data-tour={side === "employer" ? "message-reply" : undefined}
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <div className="min-w-0 flex-1">
              <Textarea
                ref={inputRef}
                rows={1}
                value={text}
                maxLength={MESSAGE_MAX}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submit();
                  }
                }}
                placeholder="Write a message…"
                aria-label="Message"
                className="min-h-10 resize-none"
              />
              {nearLimit ? <p className="nums mt-1 text-right text-xs text-muted-foreground">{text.length}/{MESSAGE_MAX}</p> : null}
            </div>
            <Button type="submit" size="icon" aria-label="Send" loading={send.isPending} disabled={!text.trim() || send.isPending}>
              <Send className="size-4" />
            </Button>
          </form>
          </>
        )}
        {side === "candidate" ? (
          <p className="mt-2 text-xs text-muted-foreground">Never share your SSN, bank details or passwords. Employers on JobsAnytime never ask you to pay.</p>
        ) : null}
      </div>
    </>
  );
}
