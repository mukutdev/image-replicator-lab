import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** Browser-only identity cache. RLS, not this cache, authorizes database access. */
export function createSessionStore(read: () => Promise<Session | null>) {
  let session: Session | null = null;
  let initialized = false;
  let pending: Promise<Session | null> | undefined;
  let revision = 0;
  const listeners = new Set<() => void>();
  return {
    snapshot: () => session,
    /** True once the browser session has been read (always false during SSR). */
    ready: () => initialized,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    set: (next: Session | null) => { revision++; initialized = true; session = next; for (const listener of listeners) listener(); },
    get: async () => {
      if (initialized) return session;
      const version = revision;
      pending ??= read().then(next => {
        if (version === revision) { session = next; initialized = true; for (const listener of listeners) listener(); }
        return session;
      }).finally(() => { pending = undefined; });
      return pending;
    },
  };
}
export const authSession = createSessionStore(async () => {
  if (typeof window === "undefined") return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
});
export async function sessionUser(): Promise<User | null> {
  if (typeof window === "undefined") return null;
  return (await authSession.get())?.user ?? null;
}