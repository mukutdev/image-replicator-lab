import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Real employer ↔ job seeker messaging, backed by Supabase RPCs. */

export const MESSAGE_MAX = 4000;

const conversationSchema = z.object({
  id: z.string(),
  candidate_id: z.string().optional(),
  side: z.enum(["employer", "candidate"]),
  other_name: z.string(),
  other_subtitle: z.string().nullable().optional(),
  job_id: z.string().nullable().optional(),
  job_title: z.string().nullable().optional(),
  application_id: z.string().nullable().optional(),
  application_status: z.string().nullable().optional(),
  last_message_at: z.string(),
  last_message_preview: z.string().nullable().optional(),
  last_from_me: z.boolean().optional().default(false),
  unread: z.boolean().optional().default(false),
  blocked: z.boolean().optional().default(false),
  can_see_full: z.boolean().optional().default(false),
  closed: z.boolean().optional().default(false),
  can_reply: z.boolean().optional().default(true),
});
export type Conversation = z.infer<typeof conversationSchema>;

const messageSchema = z.object({
  id: z.string(),
  sender_side: z.string(),
  body: z.string(),
  flagged: z.boolean().optional().default(false),
  created_at: z.string(),
});
export type ChatMessage = z.infer<typeof messageSchema>;

const flaggedSchema = z.object({
  message_id: z.string(),
  conversation_id: z.string(),
  created_at: z.string(),
  sender_side: z.string(),
  sender_email: z.string().nullable().optional(),
  company_name: z.string().nullable().optional(),
  candidate_email: z.string().nullable().optional(),
  body: z.string(),
  flag_reason: z.string().nullable().optional(),
  reviewed_at: z.string().nullable().optional(),
});
export type FlaggedMessage = z.infer<typeof flaggedSchema>;

/** RPC errors carry friendly messages — surface them as-is. */
function raise(error: { message?: string } | null): never {
  throw new Error(error?.message || "Something went wrong. Please try again.");
}

export async function getMyConversations(): Promise<Conversation[]> {
  const { data, error } = await supabase.rpc("my_conversations");
  if (error) raise(error);
  const rows = z.array(conversationSchema).parse(data ?? []);
  const ids = rows.filter(row => row.side === "employer").map(row => row.id);
  if (!ids.length) return rows;
  const people = await supabase.from("conversations").select("id, candidate_id").in("id", ids);
  // Photo lookup must never prevent opening an inbox.
  const byId = new Map((people.data ?? []).map(row => [row.id, row.candidate_id]));
  return rows.map(row => { const id = byId.get(row.id); return id ? { ...row, candidate_id: id } : row; });
}

export async function getMessages(conversationId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("id, sender_side, body, flagged, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at");
  if (error) raise(error);
  return z.array(messageSchema).parse(data ?? []);
}

export async function sendMessage(conversationId: string, body: string): Promise<string> {
  const clean = body.trim().slice(0, MESSAGE_MAX);
  const { data, error } = await supabase.rpc("send_message", { _conversation_id: conversationId, _body: clean });
  if (error) raise(error);
  return String(data);
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const { error } = await supabase.rpc("mark_conversation_read", { _conversation_id: conversationId });
  if (error) raise(error);
}

export async function getUnreadMessages(): Promise<number> {
  const { data, error } = await supabase.rpc("my_unread_messages");
  if (error) raise(error);
  return typeof data === "number" ? data : 0;
}

/** Employer starts a conversation with a candidate, optionally tied to a job. */
export async function startConversation(candidateId: string, jobId: string | null): Promise<string> {
  const { data, error } = await supabase.rpc("start_conversation", { _candidate_id: candidateId, ...(jobId ? { _job_id: jobId } : {}) });
  if (error) raise(error);
  return String(data);
}

/** Job seeker starts a conversation with the employer behind a job. */
export async function seekerStartConversation(jobId: string): Promise<string> {
  const { data, error } = await supabase.rpc("seeker_start_conversation", { _job_id: jobId });
  if (error) raise(error);
  return String(data);
}

export async function setConversationBlocked(conversationId: string, blocked: boolean): Promise<void> {
  const { error } = await supabase.rpc("set_conversation_blocked", { _conversation_id: conversationId, _blocked: blocked });
  if (error) raise(error);
}

export async function setConversationClosed(conversationId: string, closed: boolean): Promise<void> {
  const { error } = await supabase.rpc("set_conversation_closed", { _conversation_id: conversationId, _closed: closed });
  if (error) raise(error);
}

export async function getFlaggedMessages(limit = 100, status: "open" | "reviewed" | "all" = "open"): Promise<FlaggedMessage[]> {
  const { data, error } = await supabase.rpc("admin_flagged_messages", { _limit: limit, _status: status });
  if (error) raise(error);
  return z.array(flaggedSchema).parse(data ?? []);
}

export const conversationsQuery = (userId: string) =>
  queryOptions({ queryKey: ["conversations", userId], queryFn: getMyConversations });

export const messagesQuery = (conversationId: string) =>
  queryOptions({ queryKey: ["messages", conversationId], queryFn: () => getMessages(conversationId) });

export const unreadMessagesQuery = (userId: string) =>
  queryOptions({ queryKey: ["unread-messages", userId], queryFn: getUnreadMessages, refetchInterval: 60_000 });

export const flaggedMessagesQuery = (userId: string, status: "open" | "reviewed" | "all" = "open") =>
  queryOptions({ queryKey: ["admin", "flagged-messages", userId, status], queryFn: () => getFlaggedMessages(100, status) });

/** List-row preview: "You: …" when the last message was mine. */
export function previewText(c: Pick<Conversation, "last_message_preview" | "last_from_me">): string {
  const p = c.last_message_preview?.trim();
  if (!p) return "No messages yet";
  return c.last_from_me ? `You: ${p}` : p;
}

/** Date-separator label for the chat: "Today", "Yesterday", or a short date. */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}

/** True when two timestamps fall on different calendar days (separator needed). */
export function newDay(prevIso: string | null, iso: string): boolean {
  if (!prevIso) return true;
  const a = new Date(prevIso);
  const b = new Date(iso);
  return a.getFullYear() !== b.getFullYear() || a.getMonth() !== b.getMonth() || a.getDate() !== b.getDate();
}

export function timeLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
