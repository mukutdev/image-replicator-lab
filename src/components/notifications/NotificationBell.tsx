import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Archive, Bell, CheckCheck, CheckCircle2, Clock, CreditCard, Mail, MessageSquare, Mic, User, type LucideIcon, Wallet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TimeAgo } from "@/components/ui/time-ago";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import {
  applyReadLocally, badgeLabel, markNotificationsRead, markNotificationsUnread, notifKeys, recentNotificationsQuery, unreadCountQuery, snapshotNotifications, restoreNotifications,
  type AppNotification,
} from "@/lib/notifications";

/** Icon by notification kind (matched loosely so backend kind names like "new_applicant" work). */
export function kindIcon(kind: string): LucideIcon {
  const k = kind.toLowerCase();
  if (k.includes("applicant") || k.includes("application")) return User;
  if (k.includes("message")) return MessageSquare;
  if (k.includes("credit")) return Wallet;
  if (k.includes("interview") || k.includes("prescreen")) return Mic;
  if (k.includes("approved")) return CheckCircle2;
  if (k.includes("change") || k.includes("reject")) return AlertTriangle;
  if (k.includes("payment")) return CreditCard;
  if (k.includes("invite")) return Mail;
  if (k.includes("waiting")) return Clock;
  if (k.includes("closed") || k.includes("expired")) return Archive;
  return Bell;
}

/** Live badge + list refresh on new notifications for this user. */
export function useNotificationsRealtime(userId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => {
        void qc.invalidateQueries({ queryKey: notifKeys.all(userId) });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => {
        void qc.invalidateQueries({ queryKey: notifKeys.all(userId) });
      })
      .subscribe();
    const sync = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(`notifications-${userId}`);
    if (sync) sync.onmessage = () => { void qc.invalidateQueries({ queryKey: notifKeys.all(userId) }); };
    return () => { sync?.close(); void supabase.removeChannel(channel); };
  }, [userId, qc]);
}

export function useMarkRead(userId: string, read = true) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: [...notifKeys.all(userId), "update"],
    mutationFn: (ids: string[] | null) => read ? markNotificationsRead(ids) : markNotificationsUnread(ids ?? []),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: notifKeys.all(userId) });
      const snapshot = snapshotNotifications(qc, userId);
      applyReadLocally(qc, userId, ids, read);
      return snapshot;
    },
    onError: (_error, _ids, snapshot) => {
      if (snapshot) restoreNotifications(qc, snapshot);
      toast.error("Couldn't update. Please try again.");
    },
    onSuccess: () => {
      if (typeof BroadcastChannel !== "undefined") {
        const sync = new BroadcastChannel(`notifications-${userId}`);
        sync.postMessage("updated");
        sync.close();
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: notifKeys.all(userId) }),
  });
}

export function NotificationItem({ n, onOpen, userId }: { n: AppNotification; onOpen: (n: AppNotification) => void; userId: string }) {
  const Icon = kindIcon(n.kind);
  const markRead = useMarkRead(userId);
  const markUnread = useMarkRead(userId, false);
  const updating = useIsMutating({ mutationKey: [...notifKeys.all(userId), "update"] }) > 0;
  const actionLabel = n.read ? "Mark as unread" : "Mark as read";
  const ActionIcon = n.read ? Mail : CheckCheck;
  return (
    <div className={cn("group relative flex w-full items-start text-left transition-colors hover:bg-muted", !n.read && "bg-primary/10")}>
    <Button type="button" variant="ghost" disabled={updating} onClick={() => onOpen(n)}
      className="h-auto min-w-0 flex-1 items-start justify-start gap-3 whitespace-normal rounded-none px-4 py-3 text-left font-normal">
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><Icon className="size-4" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{n.title}</span>
        {n.body ? <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span> : null}
        <TimeAgo iso={n.created_at} className="mt-1 block text-xs text-muted-foreground" />
      </span>
    </Button>
    <span className="relative mr-3 mt-3 flex size-8 shrink-0 items-center justify-center">
      {!n.read ? <span className="pointer-events-none absolute size-2.5 rounded-full bg-primary group-hover:opacity-0 group-focus-within:opacity-0 [@media(hover:none)]:opacity-0" aria-label="Unread" /> : null}
      <TooltipProvider delayDuration={300}><Tooltip><TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label={actionLabel} disabled={updating}
          className={cn("size-8 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100", n.read ? "text-muted-foreground" : "text-primary")}
          onClick={(event) => { event.stopPropagation(); (n.read ? markUnread : markRead).mutate([n.id]); }}>
          <ActionIcon className="size-4" aria-hidden />
        </Button>
      </TooltipTrigger><TooltipContent>{actionLabel}</TooltipContent></Tooltip></TooltipProvider>
    </span>
    </div>
  );
}

export function useOpenNotification(userId: string, after?: () => void) {
  const navigate = useNavigate();
  const mark = useMarkRead(userId);
  return (n: AppNotification) => {
    if (!n.read) mark.mutate([n.id]);
    after?.();
    if (n.link) {
      if (/^https?:\/\//.test(n.link)) window.location.assign(n.link);
      else void navigate({ to: n.link } as never);
    }
  };
}

function Panel({ userId, onClose, inSheet = false }: { userId: string; onClose: () => void; inSheet?: boolean }) {
  const list = useQuery(recentNotificationsQuery(userId));
  const mark = useMarkRead(userId);
  const count = useQuery(unreadCountQuery(userId));
  const updating = useIsMutating({ mutationKey: [...notifKeys.all(userId), "update"] }) > 0;
  const open = useOpenNotification(userId, onClose);
  const items = list.data ?? [];
  return (
    <div className="flex h-full max-h-[inherit] flex-col">
      {/* Aron #40: on phones the sheet's close (X) sat over "Mark all as read"; keep the row clear of it. */}
      <div className={cn("flex items-center justify-between gap-3 border-b border-border px-4 py-3", inSheet && "min-h-14 pr-14")}>
        <h2 className="font-semibold text-ink">Notifications</h2>
        <Button type="button" variant="link" className="h-auto p-0 text-sm"
          disabled={!count.data || updating} onClick={() => mark.mutate(null)}>Mark all as read</Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {list.isPending ? (
          <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : list.isError ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Couldn't load notifications. Please try again.</p>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">You're all caught up.</p>
        ) : (
          <div className="divide-y divide-border">{items.map((n) => <NotificationItem key={n.id} n={n} onOpen={open} userId={userId} />)}</div>
        )}
      </div>
      <div className="border-t border-border p-2 text-center">
        <Link to="/notifications" onClick={onClose} className="block rounded-md py-2 text-sm font-medium text-primary hover:bg-muted">View all notifications</Link>
      </div>
    </div>
  );
}

export function NotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const isMobile = useIsMobile();
  const count = useQuery(unreadCountQuery(userId));
  useNotificationsRealtime(userId);
  const label = badgeLabel(count.data);
  const trigger = (
    <Button variant="ghost" size="icon" aria-label={label ? `Notifications, ${label} unread` : "Notifications"}
      className="relative size-11 rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-ink" onClick={isMobile ? () => setOpen(true) : undefined}>
      <Bell className="size-5" aria-hidden />
      {label ? <span className="nums absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">{label}</span> : null}
    </Button>
  );
  if (isMobile) {
    return (
      <>
        <TooltipProvider delayDuration={300}><Tooltip open={!open && tooltipOpen} onOpenChange={setTooltipOpen}>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger><TooltipContent>Notifications</TooltipContent>
        </Tooltip></TooltipProvider>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="right" className="w-full p-0 sm:max-w-full">
            <SheetTitle className="sr-only">Notifications</SheetTitle>
            <div className="h-full"><Panel userId={userId} onClose={() => setOpen(false)} inSheet /></div>
          </SheetContent>
        </Sheet>
      </>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <TooltipProvider delayDuration={300}><Tooltip open={!open && tooltipOpen} onOpenChange={setTooltipOpen}>
        <TooltipTrigger asChild><PopoverTrigger asChild>{trigger}</PopoverTrigger></TooltipTrigger>
        <TooltipContent>Notifications</TooltipContent>
      </Tooltip></TooltipProvider>
      <PopoverContent align="end" className="w-[360px] max-h-[70vh] overflow-hidden p-0">
        <Panel userId={userId} onClose={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}
