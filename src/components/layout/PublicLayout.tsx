import { SHOW_UPCOMING } from "@/config/features";
import { Link, useLocation } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PageTransition } from "@/components/motion/Motion";
import { ArrowUpRight, Facebook, Instagram, Mail, Menu, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { publicCountsQuery } from "@/lib/public-queries";
import { popularAreas, popularCategoriesByCount } from "@/lib/area-groups";
import { AreaLink } from "@/components/home/AreaLink";
import { useState, type ReactNode } from "react";
import { whatsappChatLink } from "@/config/contact";
import { WhatsAppIcon } from "@/components/jobsanytime/WhatsAppIcon";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { homeFor, useSessionInfo } from "@/lib/auth";
import { PublicTourHelp } from "@/components/tours/TourHelpMenu";
import { AccountPlaceholder, PublicAccountMenu, publicMenuLinks, showPostJob } from "@/components/layout/PublicAccountMenu";
import { useSignOut } from "@/components/layout/AccountChrome";
import { shortFirstName } from "@/components/layout/nav-types";
import { alertDestination } from "@/lib/audit-behavior";
import { WhatsAppChatButton } from "@/components/jobsanytime/WhatsAppChatButton";
import { SiteAssistant } from "@/components/jobsanytime/SiteAssistant";
import { useCategories } from "@/config/categories";
import { FACEBOOK_URL, INSTAGRAM_URL, validSocialUrl } from "@/config/contact";
import { GUEST_POST_PATH, startHiring } from "@/lib/hiring-path";
import { PLATFORM_DISCLAIMER } from "@/lib/home-copy";
import { IntroAnnouncement } from "@/components/layout/IntroAnnouncement";
import { HiringPromptHost } from "@/components/home/HiringPromptHost";

// Dec 14 (Mukut): "Free" is a small badge on the link instead of " — Free" in the label.
const navLinks: readonly { to: "/jobs" | "/resume" | "/employer/candidates" | "/employers" | "/recruiters"; label: string; free?: boolean }[] = [
  { to: "/jobs", label: "Find Jobs" },
  { to: "/resume", label: "Resume Builder", free: true },
  { to: "/employer/candidates", label: "Search Candidates", free: true },
  { to: "/employers", label: "For Employers" },
  { to: "/recruiters", label: "For Recruiters" },
];

/** Small "FREE" badge: sits above the link's top-right corner in the desktop menu, inline in the phone menu. */
function FreeBadge({ inline = false }: { inline?: boolean }) {
  return (
    <span className={inline
      ? "ml-2 inline-flex rounded-full bg-success-bg px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase leading-none tracking-wide text-success-fg"
      : "pointer-events-none absolute -top-1.5 right-0 rounded-full bg-hero-accent px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none tracking-wide text-hero-accent-foreground shadow-sm"}>
      Free
    </span>
  );
}

function Logo({ inverted = false, eager = false }: { inverted?: boolean; eager?: boolean }) {
  return (
    <Link to="/" className="flex items-center" aria-label="JobsAnytime home">
      <BrandLogo variant={inverted ? "dark" : "light"} eager={eager} className="h-9" />
    </Link>
  );
}

function Navbar() {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const { data: session, known } = useSessionInfo();
  const { signOut, signingOut } = useSignOut();
  const postJob = known && showPostJob(session);
  const hire = (e: React.MouseEvent) => { e.preventDefault(); setOpen(false); startHiring(); };
  // Dec 14: 7 links must stay on one line at 1280–1535px (labels were wrapping): no wrapping, tighter padding until 2xl,
  // and "WhatsApp Jobs" reads "WhatsApp" there (full label from 1536px).
  const navClass = "whitespace-nowrap rounded-lg px-2 py-2 text-sm font-medium text-ink-foreground/85 transition-colors hover:bg-ink-foreground/10 hover:text-ink-foreground 2xl:px-3";

  return (
    <header className="sticky top-0 z-40 border-b border-ink-foreground/10 bg-header-dark">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 2xl:gap-4">
        <Logo inverted eager />

        <nav className="hidden items-center gap-0.5 xl:flex 2xl:gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cn(navClass, link.free && "relative")}
              activeProps={{ className: "text-ink-foreground" }}
            >
              {link.label}
              {link.free ? <FreeBadge /> : null}
            </Link>
          ))}
          <Link {...alertDestination(session?.roles)} className={navClass}>Job Alerts</Link>
          <Link to="/whatsapp" className={navClass} activeProps={{ className: "text-ink-foreground" }}>WhatsApp<span className="hidden 2xl:inline"> Jobs</span></Link>
        </nav>

        <div className="flex items-center gap-2">
        {known && session ? <PublicTourHelp /> : null}
        <div className="hidden items-center gap-2 xl:flex">
          {/* Neutral placeholder until the session is known, so signed-in visitors never see "Sign in" flash. */}
          {!known ? <AccountPlaceholder tone="dark" className="w-24 2xl:w-36" /> : session ? <PublicAccountMenu session={session} tone="dark" /> : (
            <Link to="/login" className="inline-flex h-10 w-24 items-center justify-center whitespace-nowrap rounded-lg px-3 text-sm font-medium text-ink-foreground hover:bg-ink-foreground/10 2xl:w-36">Sign in</Link>
          )}
          {!known ? <AccountPlaceholder tone="dark" className="w-40 rounded-xl" /> : postJob ? (
            <Button asChild className="rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover">
              <a href={GUEST_POST_PATH} onClick={hire}>Post your job free</a>
            </Button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="flex size-11 items-center justify-center rounded-lg text-ink-foreground hover:bg-ink-foreground/10 xl:hidden"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        </div>
      </div>

      <AnimatePresence>
      {open ? (
        // Floats over the page (absolute) so opening/closing never shifts the page, and closes with a quick fade
        // instead of a slide (Aron Dec 7: closing lagged for a second).
        <motion.div key="mobile-menu" initial={reduce ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.08 } }}
          transition={{ duration: reduce ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-x-3 top-full mt-1 max-h-[calc(100dvh-5rem)] overflow-y-auto sm:inset-x-6 rounded-2xl border border-border bg-surface p-3 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.75rem))] shadow-overlay xl:hidden">
          <nav className="flex flex-col">
            {navLinks.map((link) => (
              <Link key={link.to} to={link.to} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-background">{link.label}{link.free ? <FreeBadge inline /> : null}</Link>
            ))}
            <Link {...alertDestination(session?.roles)} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-background">Job Alerts</Link>
            <Link to="/whatsapp" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-background">Jobs on WhatsApp</Link>
            <WhatsAppMenuLink className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-background" />
            {!known ? null : session ? (
              <>
                <p className="mt-2 border-t border-border px-3 pb-1 pt-3 text-sm font-semibold text-ink">Hello, {shortFirstName(session.fullName) || "there"}</p>
                {publicMenuLinks(session.roles).map((l) => (
                  <Link key={l.to} to={l.to as "/"} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-background">{l.label}</Link>
                ))}
                <button type="button" disabled={signingOut} onClick={() => { setOpen(false); void signOut(); }} className="rounded-lg px-3 py-3 text-left text-base font-medium text-destructive hover:bg-background">{signingOut ? "Signing out…" : "Sign out"}</button>
              </>
            ) : (
              <Link to="/login" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-background">Sign in</Link>
            )}
          </nav>
          {postJob ? (
            <Button asChild className="mt-2 mb-1 h-12 w-full bg-primary text-primary-foreground hover:bg-primary-hover">
              <a href={GUEST_POST_PATH} onClick={hire}>Post your job free</a>
            </Button>
          ) : null}
        </motion.div>
      ) : null}
      </AnimatePresence>
    </header>
  );
}

/** "Chat with us on WhatsApp" text link (mobile menu, footer); hidden until a number is set. */
function WhatsAppMenuLink({ className, iconClassName = "size-5 text-wa-green" }: { className?: string; iconClassName?: string }) {
  const link = whatsappChatLink();
  if (!link) return null;
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <WhatsAppIcon className={iconClassName} />Chat with us on WhatsApp
    </a>
  );
}

const footerCols = [
  {
    title: "Job seekers",
    links: [
      { to: "/jobs", label: "Browse jobs" },
      { to: "/resume", label: "Free AI Resume Builder" },
      { to: "/candidate/matches", label: "Jobs for you" },
      { to: "/candidate/alerts", label: "Job Alerts" },
      { to: "/job-seekers", label: "Job seeker tools" },
      { to: "/whatsapp", label: "Jobs on WhatsApp" },
    ],
  },
  {
    title: "Employers",
    links: [
      { to: "/employers", label: "For employers" },
      { to: GUEST_POST_PATH, label: "Post a job" },
      { to: "/employer/candidates", label: SHOW_UPCOMING ? "AI shortlists · Soon" : "Find candidates" },
    ],
  },
  {
    title: "Company",
    links: [
      { to: "/recruiters", label: "For recruiters" },
      { to: "/help", label: "Help" },
      { to: "/terms", label: "Terms" },
      { to: "/privacy", label: "Privacy Policy" },
      { to: "/login", label: "Sign in" },
      { to: "/signup", label: "Create account" },
    ],
  },
] as const;

function Footer() {
  const { data: session, known } = useSessionInfo();
  useCategories();
  // Same rule as the homepage: live counts, only non-zero, most jobs first.
  const facets = useQuery(publicCountsQuery());
  const topCategories = facets.data ? popularCategoriesByCount(facets.data.categories, 12) : [];
  const topAreas = facets.data ? popularAreas(facets.data.markets, 6) : [];
  const socialLinks = [
    { url: validSocialUrl(FACEBOOK_URL), label: "JobsAnytime on Facebook", Icon: Facebook },
    { url: validSocialUrl(INSTAGRAM_URL), label: "JobsAnytime on Instagram", Icon: Instagram },
  ].filter(link => link.url !== null);
  return (
    <footer className="pb-24 lg:pb-0 relative overflow-hidden bg-ink text-ink-foreground">
      <div className="absolute inset-0 bg-grid opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <Logo inverted />
            <p className="mt-4 max-w-sm text-sm text-ink-foreground/85">
              Serving Jewish communities across America. Active in NY &amp; NJ communities
              now, expanding.
            </p>
            <Link
              {...alertDestination(session?.roles)}
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-ink-foreground/15 px-4 py-2.5 text-sm font-medium hover:bg-ink-foreground/5"
            >
              <Mail className="size-4 text-hero-accent" aria-hidden />
              Get email alerts
            </Link>
            <WhatsAppMenuLink className="mt-3 flex w-fit items-center gap-2 rounded-xl border border-ink-foreground/15 px-4 py-2.5 text-sm font-medium hover:bg-ink-foreground/5" iconClassName="size-4 text-wa-green" />
            {socialLinks.length ? <div className="mt-4 flex gap-2">
              {socialLinks.map(({ url, label, Icon }) => url ? <Button key={label} asChild variant="ghost" size="icon" className="size-11 text-ink-foreground hover:bg-ink-foreground/5 hover:text-ink-foreground">
                <a href={url} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon aria-hidden className="size-5" /></a>
              </Button> : null)}
            </div> : null}
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {footerCols.map((col) => (
              <div key={col.title}>
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-foreground/85">
                  {col.title}
                </h2>
                <ul className="mt-4 space-y-3 text-sm">
                  {col.links.filter((l) => col.title !== "Company" || (l.to !== "/login" && l.to !== "/signup") || (known && !session)).map((l) => (
                    <li key={l.label}>
                      <Link
                        {...(l.to === "/candidate/alerts" ? alertDestination(session?.roles) : { to: l.to })}
                        onClick={l.to === GUEST_POST_PATH ? (e) => { e.preventDefault(); startHiring(); } : undefined}
                        className="group inline-flex items-center gap-1 text-ink-foreground/85 hover:text-ink-foreground"
                      >
                        {l.label}
                        <ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                  {col.title === "Company" && known && session ? (
                    <li><Link to={homeFor(session.roles) as "/"} className="group inline-flex items-center gap-1 text-ink-foreground/85 hover:text-ink-foreground">My dashboard<ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" /></Link></li>
                  ) : null}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <section className="mt-10 border-t border-ink-foreground/10 pt-6">
          <h2 className="text-sm font-semibold text-ink-foreground">Popular searches</h2>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3 text-sm text-ink-foreground/85">
            {topCategories.map(({ c }) => <li key={c.slug}><Link to="/jobs/category/$slug" params={{ slug: c.slug }} className="hover:text-ink-foreground">{c.name} jobs</Link></li>)}
            {topAreas.map(a => <li key={a.key}><AreaLink area={a} className="hover:text-ink-foreground">Jobs in {a.label}</AreaLink></li>)}
          </ul>
        </section>

        <p
          className="mt-10 select-none pb-[0.12em] text-center text-[9vw] font-extrabold leading-[1.15] tracking-tighter text-gradient opacity-90 lg:text-[4.5rem]"
          aria-hidden
        >
          JobsAnytime
        </p>

        <p className="mx-auto max-w-3xl border-t border-ink-foreground/10 pt-6 text-center text-xs leading-relaxed text-ink-foreground/75">{PLATFORM_DISCLAIMER}</p>
        <div className="flex flex-col items-center justify-between gap-3 pb-6 pt-4 font-mono text-[11px] text-ink-foreground/75 sm:flex-row">
          <span>© 2026 JobsAnytime · Brooklyn, NY</span>
          {SHOW_UPCOMING ? <span>WhatsApp alerts coming soon</span> : null}
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: location => location.pathname });
  const isHome = pathname === "/";
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <IntroAnnouncement pathname={pathname} />
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 pb-20 outline-none lg:pb-0">{isHome ? children : <PageTransition>{children}</PageTransition>}</main>
      <Footer />
      <WhatsAppChatButton pathname={pathname} />
      <SiteAssistant pathname={pathname} />
      <HiringPromptHost />
    </div>
  );
}
