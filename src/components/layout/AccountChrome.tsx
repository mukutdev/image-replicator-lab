import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PauseCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PAUSED_MESSAGE, clearUserLocalStorage } from "@/lib/auth";
import { isPublicQuery } from "@/lib/query-cache";

/** Sign out: stop queries, clear cache, end session, land on home with a toast. */
export function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await qc.cancelQueries();
      clearUserLocalStorage();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      qc.removeQueries({ predicate: (q) => !isPublicQuery(q.queryKey) });
      await navigate({ to: "/", replace: true });
      toast.success("You're signed out. See you soon.");
    } catch {
      setSigningOut(false);
      toast.error("We couldn't sign you out. Please try again.");
    }
  };
  return { signOut, signingOut };
}

export function PausedNotice() {
  return (
    <div role="alert" className="flex items-center gap-3 border-b border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive sm:px-6">
      <PauseCircle className="size-5 shrink-0" aria-hidden />
      {PAUSED_MESSAGE}
    </div>
  );
}

export function PausedBlock({ what }: { what: string }) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-8 text-center">
      <PauseCircle className="mx-auto size-10 text-destructive" aria-hidden />
      <h1 className="mt-4 text-xl font-bold text-ink">{PAUSED_MESSAGE}</h1>
      <p className="mt-2 text-sm text-muted-foreground">While your account is paused you can't {what}.</p>
    </div>
  );
}
