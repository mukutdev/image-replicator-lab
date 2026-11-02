import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { routeTree } from "./routeTree.gen";
import { PageSkeleton } from "@/components/motion/Skeletons";
import { configureListCaches, connectRelatedInvalidation, isPublicQuery, queryDefaults } from "@/lib/query-cache";
import { clearUserLocalStorage } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { authSession } from "@/lib/auth-session";

/** 401 / expired-JWT from any Supabase call. */
function isAuthError(err: unknown) {
  const e = err as { message?: string; status?: number; code?: string } | null;
  const text = `${e?.message ?? ""} ${e?.code ?? ""} ${e?.status ?? ""}`;
  return /401|jwt expired|invalid jwt|refresh token/i.test(text);
}

let refreshInFlight: Promise<boolean> | null = null;
/** Refresh the session once; concurrent failures share the same attempt. */
function refreshSessionOnce(): Promise<boolean> {
  refreshInFlight ??= supabase.auth
    .refreshSession()
    .then(({ data, error }) => !error && !!data.session)
    .catch(() => false)
    .finally(() => { refreshInFlight = null; });
  return refreshInFlight;
}

/**
 * On an auth error: refresh the session once and retry (via invalidation).
 * If that fails, sign out cleanly — cancel in-flight work, drop private caches
 * and user localStorage — with a single toast.
 */
async function recoverOrSignOut(client: QueryClient) {
  if (typeof window === "undefined") return;
  const hadSession = !!(await authSession.get());
  if (!hadSession) return; // public call failing; nothing to recover
  if (await refreshSessionOnce()) {
    void client.invalidateQueries();
    return;
  }
  await client.cancelQueries({ predicate: (q) => !isPublicQuery(q.queryKey) });
  client.removeQueries({ predicate: (q) => !isPublicQuery(q.queryKey) });
  clearUserLocalStorage();
  await supabase.auth.signOut();
  toast.error("Your session expired, please sign in again.");
}

export const getRouter = () => {
  let queryClient: QueryClient;
  const onAuthError = (err: unknown) => { if (isAuthError(err)) void recoverOrSignOut(queryClient); };
  queryClient = new QueryClient({
    defaultOptions: { queries: queryDefaults },
    queryCache: new QueryCache({ onError: onAuthError }),
    mutationCache: new MutationCache({ onError: onAuthError }),
  });
  configureListCaches(queryClient);
  connectRelatedInvalidation(queryClient);

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadDelay: 0,
    defaultPreloadStaleTime: 0,
    defaultPendingComponent: PageSkeleton,
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  });

  // Pending UI is synchronous shared code, not another chunk that can itself go blank.
  for (const route of Object.values(router.routesById)) {
    if (!route.options.pendingComponent) {
      route.options.pendingComponent = () => <PageSkeleton path={route.fullPath} />;
    }
  }

  return router;
};
