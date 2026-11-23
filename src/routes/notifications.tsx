import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery, useIsMutating, useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NotificationItem, useMarkRead, useNotificationsRealtime, useOpenNotification } from "@/components/notifications/NotificationBell";
import { homeFor, requireSignedIn } from "@/lib/auth";
import { listNotifications, notifKeys, unreadCountQuery } from "@/lib/notifications";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

const PAGE = 20;

export const Route = createFileRoute("/notifications")({
  ssr: false,
  head: () => pageHead("Notifications", "All your JobsAnytime notifications in one place."),
  beforeLoad: ({ location, context }) => requireSignedIn(location.href, context.queryClient),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { session } = Route.useRouteContext();
  const userId = session.userId;
  const [tab, setTab] = useState<"all" | "unread">("all");
  useNotificationsRealtime(userId);
  const mark = useMarkRead(userId);
  const count = useQuery(unreadCountQuery(userId));
  const updating = useIsMutating({ mutationKey: [...notifKeys.all(userId), "update"] }) > 0;
  const open = useOpenNotification(userId);
  const q = useInfiniteQuery({
    queryKey: [...notifKeys.all(userId), "page"],
    queryFn: ({ pageParam }) => listNotifications(PAGE, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.length < PAGE ? undefined : last[last.length - 1]?.created_at),
  });
  const all = q.data?.pages.flat() ?? [];
  const items = tab === "unread" ? all.filter((n) => !n.read) : all;
  const home = session.roles.length ? homeFor(session.roles) : "/";

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
        <Link to="/"><BrandLogo className="h-7" /></Link>
        <Button asChild variant="ghost" size="sm"><a href={home}><ArrowLeft className="size-4" /> Back to dashboard</a></Button>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-8 outline-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-ink">Notifications</h1>
          <Button type="button" variant="link" className="h-auto p-0 text-sm"
            disabled={!count.data || updating} onClick={() => mark.mutate(null)}>Mark all as read</Button>
        </div>
        <div className="mt-4 inline-flex rounded-lg border border-border bg-surface p-1" role="tablist">
          {(["all", "unread"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={cn("rounded-md px-4 py-1.5 text-sm font-medium", tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-ink")}>
              {t === "all" ? "All" : "Unread"}
            </button>
          ))}
        </div>
        <div className="mt-4 overflow-hidden rounded-xl border border-border bg-surface">
          {q.isPending ? (
            <div className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : q.isError ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Couldn't load notifications. Please try again.</p>
          ) : items.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">You're all caught up.</p>
          ) : (
            <div className="divide-y divide-border">{items.map((n) => <NotificationItem key={n.id} n={n} onOpen={open} userId={userId} />)}</div>
          )}
        </div>
        {q.hasNextPage ? (
          <div className="mt-4 text-center">
            <Button variant="outline" onClick={() => void q.fetchNextPage()} disabled={q.isFetchingNextPage}>
              {q.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          </div>
        ) : null}
      </main>
    </div>
  );
}
