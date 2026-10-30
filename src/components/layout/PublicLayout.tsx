import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PageTransition } from "@/components/motion/Motion";
import { ArrowUpRight, Menu, MessageCircle, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { homeFor, useSessionInfo } from "@/lib/auth";

const navLinks = [
  { to: "/jobs", label: "Find Jobs" },
  { to: "/employers", label: "For Employers" },
  { to: "/signup", label: "Job Alerts" },
] as const;

function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <span
      className={`relative flex items-center justify-center rounded-lg bg-ink text-ink-foreground ${className}`}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-[60%]" fill="none">
        <path d="M5 12a7 7 0 0 1 7-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M19 12a7 7 0 0 1-7 7" className="stroke-primary" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="12" cy="12" r="2.4" className="fill-accent-cyan" />
      </svg>
    </span>
  );
}

function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2">
      <LogoMark className={inverted ? "size-8 ring-1 ring-ink-foreground/20" : "size-8"} />
      <span
        className={`text-lg font-extrabold tracking-tight ${inverted ? "text-ink-foreground" : "text-ink"}`}
      >
        JobsAnytime
      </span>
    </Link>
  );
}

function Navbar() {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const { data: session } = useSessionInfo();

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 rounded-2xl border border-border bg-surface/80 pl-3 pr-2 backdrop-blur-xl">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-ink"
              activeProps={{ className: "text-ink" }}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-1 md:flex">
          <Link
            to={(session ? homeFor(session.roles) : "/login") as "/login"}
            className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-background"
          >
            {session ? "My account" : "Sign in"}
          </Link>
          <Button asChild className="rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover">
            <Link to="/employer/jobs/new">Post your job free</Link>
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          className="flex size-11 items-center justify-center rounded-lg text-ink md:hidden"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      <AnimatePresence>
      {open ? (
        <motion.div key="mobile-menu" initial={{ opacity: 0, x: reduce ? 0 : 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduce ? 0 : 24 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mt-2 max-w-7xl rounded-2xl border border-border bg-surface p-3 md:hidden">
          <nav className="flex flex-col">
            {[...navLinks, { to: (session ? homeFor(session.roles) : "/login") as "/login", label: session ? "My account" : "Sign in" }].map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-background"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <Button asChild className="mt-2 w-full bg-primary text-primary-foreground hover:bg-primary-hover">
            <Link to="/employer/jobs/new" onClick={() => setOpen(false)}>
              Post your job free
            </Link>
          </Button>
        </motion.div>
      ) : null}
      </AnimatePresence>
    </header>
  );
}

const footerCols = [
  {
    title: "Job seekers",
    links: [
      { to: "/jobs", label: "Browse jobs" },
      { to: "/candidate/matches", label: "My AI matches" },
      { to: "/signup", label: "WhatsApp alerts" },
    ],
  },
  {
    title: "Employers",
    links: [
      { to: "/employer/jobs/new", label: "Post a job" },
      { to: "/employer/candidates", label: "AI shortlists" },
    ],
  },
  {
    title: "Company",
    links: [
      { to: "/employers", label: "About" },
      { to: "/login", label: "Sign in" },
      { to: "/signup", label: "Create account" },
    ],
  },
] as const;

function Footer() {
  return (
    <footer className="relative overflow-hidden bg-ink text-ink-foreground">
      <div className="absolute inset-0 bg-grid opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <Logo inverted />
            <p className="mt-4 max-w-sm text-sm text-ink-foreground/65">
              Serving Jewish communities across America, and growing. Active in NY &amp; NJ communities
              now, expanding. Every match comes with the reasons behind it.
            </p>
            <Link
              to="/signup"
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-ink-foreground/15 px-4 py-2.5 text-sm font-medium hover:bg-ink-foreground/5"
            >
              <MessageCircle className="size-4 text-wa-green" aria-hidden />
              Join WhatsApp alerts
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {footerCols.map((col) => (
              <div key={col.title}>
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-foreground/45">
                  {col.title}
                </p>
                <ul className="mt-4 space-y-3 text-sm">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link
                        to={l.to}
                        className="group inline-flex items-center gap-1 text-ink-foreground/80 hover:text-ink-foreground"
                      >
                        {l.label}
                        <ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <p
          className="mt-10 select-none text-center text-[9vw] font-extrabold leading-none tracking-tighter text-gradient opacity-90 lg:text-[4.5rem]"
          aria-hidden
        >
          JobsAnytime
        </p>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-ink-foreground/10 py-6 font-mono text-[11px] text-ink-foreground/50 sm:flex-row">
          <span>© 2026 JobsAnytime · Brooklyn, NY</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 animate-pulse-dot rounded-full bg-wa-green" />
            All systems operational
          </span>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="flex-1"><PageTransition>{children}</PageTransition></main>
      <Footer />
    </div>
  );
}
