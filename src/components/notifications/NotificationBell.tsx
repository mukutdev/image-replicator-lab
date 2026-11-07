import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Archive, Bell, CheckCircle2, Clock, CreditCard, Mail, MessageSquare, Mic, User, type LucideIcon,, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TimeAgo } from "@/components/ui/time-ago";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import {
  applyReadLocally, badgeLabel, markNotificationsRead, notifKeys, recentNotificationsQuery, unreadCountQuery,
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
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, qc]);
}

export function useMarkRead(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[] | null) => markNotificationsRead(ids),
    onMutate: (ids) => applyReadLocally(qc, userId, ids),
    onSettled: () => qc.invalidateQueries({ queryKey: notifKeys.all(userId) }),
  });
}

export function NotificationItem({ n, onOpen }: { n: AppNotification; onOpen: (n: AppNotification) => void }) {
  const Icon = kindIcon(n.kind);
  return (
    <button type="button" onClick={() => onOpen(n)}
      className={cn("flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted", !n.read && "bg-primary/10")}>
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><Icon className="size-4" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{n.title}</span>
        {n.body ? <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span> : null}
        <TimeAgo iso={n.created_at} className="mt-1 block text-xs text-muted-foreground" />
      </span>
      {!n.read ? <span className="mt-2 size-2.5 shrink-0 rounded-full bg-primary" aria-label="Unread" /> : null}
    </button>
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

function Panel({ userId, onClose }: { userId: string; onClose: () => void }) {
  const list = useQuery(recentNotificationsQuery(userId));
  const mark = useMarkRead(userId);
  const open = useOpenNotification(userId, onClose);
  const items = list.data ?? [];
  return (
    <div className="flex h-full max-h-[inherit] flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="font-semibold text-ink">Notifications</h2>
        <button type="button" className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
          disabled={!items.some((n) => !n.read)} onClick={() => mark.mutate(null)}>Mark all as read</button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {list.isPending ? (
          <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : list.isError ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Couldn't load notifications. Please try again.</p>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">You're all caught up.</p>
        ) : (
          <div className="divide-y divide-border">{items.map((n) => <NotificationItem key={n.id} n={n} onOpen={open} />)}</div>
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
        {trigger}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="right" className="w-full p-0 sm:max-w-full">
            <SheetTitle className="sr-only">Notifications</SheetTitle>
            <div className="h-full pt-8"><Panel userId={userId} onClose={() => setOpen(false)} /></div>
          </SheetContent>
        </Sheet>
      </>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="end" className="w-[360px] max-h-[70vh] overflow-hidden p-0">
        <Panel userId={userId} onClose={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}
