import { CandidateAvatar } from "@/components/jobsanytime/CandidateAvatar";
import { Link } from "@tanstack/react-router";
import { ChevronDown, LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { avatarTone, initials, shortFirstName } from "@/components/layout/nav-types";
import { useSignOut } from "@/components/layout/AccountChrome";
import { homeFor, type SessionInfo } from "@/lib/auth";
import { cn } from "@/lib/utils";

type Session = NonNullable<SessionInfo>;
type MenuLink = { to: string; label: string };

/** Main links per role for the public header menu (Dashboard first). */
export function publicMenuLinks(roles: Session["roles"]): MenuLink[] {
  if (roles.includes("admin")) return [{ to: "/admin", label: "Dashboard" }, { to: "/admin/jobs", label: "Jobs to review" }, { to: "/admin/employers", label: "Employers" }, { to: "/admin/candidates", label: "Job seekers" }];
  if (roles.includes("employer")) return [{ to: "/employer", label: "Dashboard" }, { to: "/employer/jobs", label: "My jobs" }, { to: "/employer/applicants", label: "Applicants" }, { to: "/employer/messages", label: "Messages" }];
  if (roles.includes("candidate")) return [{ to: "/candidate", label: "Dashboard" }, { to: "/candidate/matches", label: "Jobs for you" }, { to: "/candidate/applications", label: "Applications" }, { to: "/candidate/saved", label: "Saved jobs" }];
  return [{ to: homeFor(roles), label: "Dashboard" }];
}

/** "Post your job free" shows for signed-out visitors and employers only. */
export function showPostJob(session: SessionInfo | undefined): boolean {
  if (!session) return true;
  if (session.roles.includes("admin")) return false;
  return session.roles.includes("employer");
}

/** Same width as the account button, shown until the session is known (SSR/hydration). */
export function AccountPlaceholder({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  return <span aria-hidden className={cn("inline-block h-10 w-36 rounded-full", tone === "dark" ? "bg-ink-foreground/15" : "bg-muted/60", className)} />;
}

/** tone="dark" is for the navy public header (white text). */
export function PublicAccountMenu({ session, tone = "light" }: { session: Session; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  const { signOut, signingOut } = useSignOut();
  const name = session.fullName?.trim() || "";
  const first = shortFirstName(name);
  const role = session.roles.includes("admin") ? "Admin" : session.roles.includes("employer") ? "Employer" : "Job seeker";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className={cn("h-10 min-w-36 shrink-0 justify-start gap-2 rounded-full px-1 pr-2.5", dark && "hover:bg-ink-foreground/10 focus-visible:ring-ink-foreground/70")} aria-label={`Account menu for ${name || session.email}`}>
          {role === "Job seeker" ? <CandidateAvatar userId={session.userId} name={name} size="sm" fallbackClassName={avatarTone(session.userId)} /> : <Avatar className="size-8"><AvatarFallback className={cn("text-xs font-semibold", avatarTone(session.userId))}>{initials(name) || "?"}</AvatarFallback></Avatar>}
          <span className={cn("whitespace-nowrap text-left text-sm font-medium", dark ? "text-ink-foreground" : "text-ink")}>{first ? `Hello, ${first}` : "Account"}</span>
          <ChevronDown className={cn("size-4 shrink-0", dark ? "text-ink-foreground/80" : "text-muted-foreground")} aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <div className="px-2 py-2">
          <p className="truncate text-sm font-semibold text-ink">{name || "Your account"}</p>
          <p className="truncate text-xs text-muted-foreground">{session.email}</p>
          <p className="mt-1 text-xs text-muted-foreground">{role}</p>
        </div>
        <DropdownMenuSeparator />
        {publicMenuLinks(session.roles).map((l) => (
          <DropdownMenuItem key={l.to} asChild><Link to={l.to as "/"}>{l.label}</Link></DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={signingOut} onSelect={(e) => { e.preventDefault(); void signOut(); }} className="text-destructive focus:text-destructive">
          <LogOut className="size-4" aria-hidden />{signingOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
