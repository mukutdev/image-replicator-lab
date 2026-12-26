import { useEffect, useState } from "react";
import { track } from "@/lib/site-analytics";
import { whatsappChatLink } from "@/config/contact";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { useFeatureOn } from "@/lib/feature-switches";

/** Pages where the floating button would sit over a form or its submit buttons. */
// Aron #13: also the profile and resume editors, where it covered the Save / Done buttons on phones.
const HIDDEN_PATHS = ["/post-a-job", "/employer/jobs/new", "/login", "/signup", "/forgot-password", "/reset-password", "/welcome", "/setup-company", "/candidate/profile", "/candidate/resume"];
export function whatsAppHiddenOn(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return HIDDEN_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}
/** A single job page has a sticky Apply bar under 1024px (/jobs/<slug>, not category or location lists). */
export function hasStickyApplyBar(pathname: string) {
  return /^\/jobs\/(?!category\/|location\/)[^/]+\/?$/.test(pathname);
}

/**
 * Round WhatsApp chat button. Hidden until a number is set in src/config/contact.ts,
 * on form pages, while any dialog is open and below 340px wide (see .wa-chat in styles.css).
 * On phones it clears the job page's Apply bar or the seeker tab bar.
 */
const PLACEMENT = {
  /** Public pages without a bottom bar. */
  public: "bottom-[calc(1rem+env(safe-area-inset-bottom))]",
  /** Job page: clears the sticky Apply bar under 1024px. */
  apply: "bottom-[calc(5.75rem+env(safe-area-inset-bottom))]",
  /** Signed-in seeker area: sits above the bottom tab bar under 1024px. */
  workspace: "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]",
} as const;

/** Walkthrough Dec 3: on phones the bubble covered the homepage Search button. Hide it (under 1024px) while any
 *  element marked data-wa-avoid (search boxes) is on screen. Also used by the "Ask JobsAnytime" button (Aron Dec 13 #5). */
export function useAvoidedOnScreen(pathname: string) {
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = Array.from(document.querySelectorAll("[data-wa-avoid]"));
    if (!els.length) { setCovered(false); return; }
    const seen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); }
      setCovered(seen.size > 0 && window.innerWidth < 1024);
    });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);
  return covered;
}

export function WhatsAppChatButton({ placement = "public", pathname = "" }: { placement?: "public" | "workspace"; pathname?: string }) {
  const link = whatsappChatLink();
  const on = useFeatureOn("whatsapp_chat_button");
  const covered = useAvoidedOnScreen(pathname);
  if (!on || !link || whatsAppHiddenOn(pathname) || covered) return null;
  const spot = placement === "workspace" ? PLACEMENT.workspace : hasStickyApplyBar(pathname) ? PLACEMENT.apply : PLACEMENT.public;
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => track("whatsapp_clicked", { source: "chat_button", page: pathname })}
      aria-label="Chat with JobsAnytime on WhatsApp"
      className={`wa-chat fixed ${spot} right-[max(1rem,env(safe-area-inset-right))] z-30 flex size-12 items-center justify-center rounded-full bg-wa-green text-primary-foreground shadow-card-hover transition-transform hover:scale-105 lg:bottom-5 lg:right-5 lg:size-11`}
    >
      <WhatsAppIcon className="size-6 lg:size-5" />
    </a>
  );
}
