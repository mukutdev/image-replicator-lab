import { z } from "zod";
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/db/errors";

export const notificationSchema = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  body: z.string().nullable().optional(),
  link: z.string().nullable().optional(),
  read: z.boolean(),
  created_at: z.string(),
});
export type AppNotification = z.infer<typeof notificationSchema>;

const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;

/** Badge text: real count, "9+" above nine, nothing at zero. */
export function badgeLabel(count: number | undefined): string | null {
  if (!count || count <= 0) return null;
  return count > 9 ? "9+" : String(count);
}

export async function listNotifications(limit: number, before?: string | null): Promise<AppNotification[]> {
  const { data, error } = await rpc("my_notifications", { _limit: limit, _before: before ?? null });
  if (error) throw new Error(friendlyError(error));
  return z.array(notificationSchema).parse(data ?? []);
}

export async function unreadNotificationCount(): Promise<number> {
  const { data, error } = await rpc("unread_notification_count");
  if (error) throw new Error(friendlyError(error));
  return typeof data === "number" ? data : Number(data ?? 0) || 0;
}

export async function markNotificationsRead(ids: string[] | null): Promise<void> {
  const { error } = await rpc("mark_notifications_read", { _ids: ids });
  if (error) throw new Error(friendlyError(error));
}

export async function markNotificationsUnread(ids: string[]): Promise<void> {
  const { error } = await rpc("mark_notifications_unread", { _ids: ids });
  if (error) throw new Error(friendlyError(error));
}

export const notifKeys = {
  all: (userId: string) => ["notifications", userId] as const,
  count: (userId: string) => ["notifications", userId, "count"] as const,
  recent: (userId: string) => ["notifications", userId, "recent"] as const,
};

export const unreadCountQuery = (userId: string) => ({ queryKey: notifKeys.count(userId), queryFn: unreadNotificationCount, staleTime: 30_000 });
export const recentNotificationsQuery = (userId: string) => ({ queryKey: notifKeys.recent(userId), queryFn: () => listNotifications(10), staleTime: 30_000 });

/** Update all loaded pages once per ID, even when the recent list overlaps them. */
export function applyReadLocally(qc: QueryClient, userId: string, ids: string[] | null, read = true) {
  const changed = new Set<string>();
  const mark = (n: AppNotification) => {
    if (n.read === read || (ids && !ids.includes(n.id))) return n;
    changed.add(n.id);
    return { ...n, read };
  };
  qc.setQueriesData<unknown>({ queryKey: notifKeys.all(userId) }, (old: unknown) => {
    if (Array.isArray(old)) return (old as AppNotification[]).map(mark);
    if (old && typeof old === "object" && "pages" in old) {
      const o = old as { pages: AppNotification[][] };
      return { ...o, pages: o.pages.map((p) => p.map(mark)) };
    }
    return old;
  });
  qc.setQueryData<number>(notifKeys.count(userId), (c) => (ids === null && read ? 0 : c === undefined ? undefined : Math.max(0, c + (read ? -changed.size : changed.size))));
}

export function snapshotNotifications(qc: QueryClient, userId: string) {
  return qc.getQueriesData({ queryKey: notifKeys.all(userId) });
}

export function restoreNotifications(qc: QueryClient, snapshot: ReturnType<typeof snapshotNotifications>) {
  for (const [key, data] of snapshot) qc.setQueryData(key, data);
}
