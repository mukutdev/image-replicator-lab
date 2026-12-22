import { useEffect, useState } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { PASSWORD_NUDGE_KEY, shouldNudgePassword, snoozeUntil } from "@/lib/password-nudge";

/** One-line offer to add a password so the next sign-in needs no email code. "Not now" hides it for 30 days. */
export function PasswordNotice({ settingsTo }: { settingsTo: NonNullable<LinkProps["to"]> }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let alive = true;
    const check = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      let snoozed: string | null = null;
      try {
        snoozed = window.localStorage.getItem(PASSWORD_NUDGE_KEY);
      } catch {
        /* storage blocked */
      }
      if (alive)
        setShow(
          !!user && shouldNudgePassword(user.user_metadata, user.app_metadata, snoozed, Date.now()),
        );
    };
    void check();
    const hide = () => setShow(false);
    window.addEventListener("ja:password-set", hide);
    return () => {
      alive = false;
      window.removeEventListener("ja:password-set", hide);
    };
  }, []);
  if (!show) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-muted px-4 py-3 text-sm sm:px-6">
      <span>Sign in faster next time: add a password, so you don't need an email code.</span>
      <Link to={settingsTo} hash="password" className="font-semibold text-primary hover:underline">
        Add a password
      </Link>
      <button
        type="button"
        className="text-muted-foreground hover:text-ink hover:underline"
        onClick={() => {
          try {
            window.localStorage.setItem(PASSWORD_NUDGE_KEY, snoozeUntil(Date.now()));
          } catch {
            /* storage blocked */
          }
          setShow(false);
        }}
      >
        Not now
      </button>
    </div>
  );
}
