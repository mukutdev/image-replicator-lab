import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { authSession } from "@/lib/auth-session";
import { clearUserLocalStorage, sessionInfoQuery, type SessionInfo } from "@/lib/auth";
import { isPublicQuery } from "@/lib/query-cache";

/** known: the session (and its roles) is settled; false during SSR and hydration so UI can show a neutral placeholder. */
type AuthState = { data: SessionInfo | undefined; isLoading: boolean; isPending: boolean; isError: boolean; error: Error | null; known: boolean };
const AuthContext = createContext<AuthState>({ data: undefined, isLoading: true, isPending: true, isError: false, error: null, known: false });
export function useAuth() { return useContext(AuthContext); }
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const router = useRouter();
  const session = useSyncExternalStore(authSession.subscribe, authSession.snapshot, () => null);
  const ready = useSyncExternalStore(authSession.subscribe, authSession.ready, () => false);
  const info = useQuery({ ...sessionInfoQuery(session?.user.id ?? null), enabled: !!session });
  useEffect(() => {
    let currentId = authSession.snapshot()?.user.id;
    let alive = true;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      const nextId = next?.user.id;
      const changed = nextId !== currentId;
      const previousId = currentId;
      // Synchronous identity update; never await Supabase work inside its callback.
      authSession.set(next);
      currentId = nextId;
      if (!changed && event !== "USER_UPDATED" && event !== "SIGNED_OUT") return;
      void (async () => {
        if (changed || event === "SIGNED_OUT") {
          await client.cancelQueries({ predicate: q => !isPublicQuery(q.queryKey) });
          client.removeQueries({ predicate: q => !isPublicQuery(q.queryKey) });
          if (previousId) clearUserLocalStorage(previousId);
        } else if (event === "USER_UPDATED") {
          await client.invalidateQueries({ queryKey: ["session-info", nextId] });
        }
        if (alive) await router.invalidate();
      })();
    });
    void authSession.get().catch(() => authSession.set(null));
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [client, router]);
  const value: AuthState = session ? { data: info.data, isLoading: info.isLoading, isPending: info.isPending, isError: info.isError, error: info.error, known: !info.isPending } : { data: null, isLoading: false, isPending: false, isError: false, error: null, known: ready };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}