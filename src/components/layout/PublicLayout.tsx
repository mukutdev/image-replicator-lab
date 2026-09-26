import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

const navLinks = [
  { to: "/jobs", label: "Find Jobs" },
  { to: "/employers", label: "For Employers" },
] as const;

function Logo() {
  return (
    <Link to="/" className="text-lg font-bold tracking-tight text-ink-foreground">
      Jobs<span className="text-primary">Anytime</span>
    </Link>
  );
}

function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-ink">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />

        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="text-sm font-medium text-ink-foreground/80 transition-colors hover:text-ink-foreground"
              activeProps={{ className: "text-ink-foreground font-semibold" }}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/login"
            className="text-sm font-medium text-ink-foreground/80 transition-colors hover:text-ink-foreground"
          >
            Sign in
          </Link>
          <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
            <Link to="/employer/jobs/new">Post a Job</Link>
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          className="text-ink-foreground md:hidden"
        >
          {open ? <Menu className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open ? (
        <div className="border-t border-ink-foreground/10 px-4 pb-4 md:hidden">
          <nav className="flex flex-col gap-1 py-2">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-2 text-sm font-medium text-ink-foreground/80 hover:bg-ink-foreground/10"
              >
                {link.label}
              </Link>
            ))}
            <Link
              to="/login"
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-2 text-sm font-medium text-ink-foreground/80 hover:bg-ink-foreground/10"
            >
              Sign in
            </Link>
          </nav>
          <Button
            asChild
            className="w-full bg-primary text-primary-foreground hover:bg-primary-hover"
          >
            <Link to="/employer/jobs/new" onClick={() => setOpen(false)}>
              Post a Job
            </Link>
          </Button>
        </div>
      ) : null}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 bg-ink">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-ink-foreground/70">
            AI-powered hiring for the New York and New Jersey tristate area.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink-foreground">Candidates</p>
          <ul className="mt-3 space-y-2 text-sm text-ink-foreground/70">
            <li>
              <Link to="/jobs" className="hover:text-ink-foreground">
                Browse jobs
              </Link>
            </li>
            <li>
              <Link to="/candidate/matches" className="hover:text-ink-foreground">
                My matches
              </Link>
            </li>
            <li>
              <Link to="/signup" className="hover:text-ink-foreground">
                Create an account
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink-foreground">Employers</p>
          <ul className="mt-3 space-y-2 text-sm text-ink-foreground/70">
            <li>
              <Link to="/employers" className="hover:text-ink-foreground">
                Why JobsAnytime
              </Link>
            </li>
            <li>
              <Link to="/employer/jobs/new" className="hover:text-ink-foreground">
                Post a job
              </Link>
            </li>
            <li>
              <Link to="/employer/billing" className="hover:text-ink-foreground">
                Pricing
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink-foreground">Company</p>
          <ul className="mt-3 space-y-2 text-sm text-ink-foreground/70">
            <li>Brooklyn, NY</li>
            <li>hello@jobsanytime.example</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-foreground/10 px-4 py-6 text-center text-xs text-ink-foreground/60 sm:px-6">
        © 2026 JobsAnytime. All rights reserved.
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export { X };
