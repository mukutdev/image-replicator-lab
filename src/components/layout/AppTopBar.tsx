import { CandidateAvatar } from "@/components/jobsanytime/CandidateAvatar";
import { TourHelpMenu } from "@/components/tours/TourHelpMenu";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, Building2, ChevronDown, HelpCircle, Loader2, LogOut, Search, Settings, User } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { cn } from "@/lib/utils";
import { avatarTone, shortFirstName, initials, type NavTo } from "./nav-types";

interface AppTopBarProps {
  workspaceLabel: string;
  pageTitle: string;
  /** Section or list page this page sits under, e.g. "Your jobs". */
  parentLabel?: string | undefined;
  /** Menu section the page belongs to, e.g. "Hiring". */
  sectionLabel?: string | undefined;
  onOpenPalette: () => void;
  userId?: string | undefined;
  userName: string;
  userRole: string;
  settingsTo?: NavTo | undefined;
  userEmail?: string | undefined;
  profileLink?: { to: NavTo; label: string } | undefined;
  workspaces?: readonly { to: NavTo; label: string }[] | undefined;
  onSignOut?: (() => void) | undefined;
  signingOut?: boolean | undefined;
}

/** 64px workspace header: page title, jump-to search, notifications, account. */
export function AppTopBar({
  workspaceLabel,
  pageTitle,
  parentLabel,
  sectionLabel,
  onOpenPalette,
  userId,
  userName,
  userRole,
  settingsTo,
  userEmail,
  profileLink,
  workspaces,
  onSignOut,
  signingOut,
}: AppTopBarProps) {
  const firstName = shortFirstName(userName);
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-surface px-4 sm:gap-3 sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="hidden shrink-0 sm:inline-flex lg:hidden">
          <BrandLogo className="h-6" />
        </span>
        {/* Phones: short page title (PageHeader hides its own). */}
        <p className="min-w-0 truncate text-[16px] font-semibold text-ink lg:hidden">
          {pageTitle || workspaceLabel}
        </p>
        {/* Desktop: breadcrumb only; the big title lives in PageHeader. */}
        <nav aria-label="Breadcrumb" className="hidden min-w-0 lg:block">
          <ol className="flex min-w-0 items-center gap-1.5 text-sm">
            {[sectionLabel, parentLabel].filter(Boolean).map((crumb) => (
              <li key={crumb} className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                <span className="truncate">{crumb}</span>
                <span className="text-muted-foreground/60" aria-hidden>›</span>
              </li>
            ))}
            <li className="min-w-0 truncate font-medium text-ink" aria-current="page">
              {pageTitle || workspaceLabel}
            </li>
          </ol>
        </nav>
      </div>

      <button
        type="button"
        onClick={onOpenPalette}
        className="hidden h-9 w-56 items-center gap-2 rounded-lg border border-input bg-surface px-3 text-sm text-placeholder transition-colors hover:border-brand-300 hover:bg-muted/40 md:flex xl:w-72"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left">Search or jump to…</span>
        <kbd className="nums shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
          Ctrl K
        </kbd>
      </button>
      <button
        type="button"
        onClick={onOpenPalette}
        aria-label="Search or jump to a page"
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg border border-input text-muted-foreground transition-colors hover:bg-surface-hover hover:text-ink",
          "md:hidden",
        )}
      >
        <Search className="size-4" aria-hidden />
      </button>

      {userId ? <NotificationBell userId={userId} /> : null}
      {userId ? <TourHelpMenu /> : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="h-10 shrink-0 gap-2 rounded-full px-1 sm:pl-1 sm:pr-2.5"
            aria-label={`Account menu for ${userName}`}
          >
            {settingsTo === "/candidate/settings" && userId ? <CandidateAvatar userId={userId} name={userName} className="size-8" fallbackClassName={avatarTone(userId)} /> : <Avatar className="size-8">
              <AvatarFallback className={cn("text-xs font-semibold", avatarTone(userId))}>
                {initials(userName) || "?"}
              </AvatarFallback>
            </Avatar>}
            {firstName ? <span className="hidden whitespace-nowrap text-sm font-medium text-ink sm:inline">Hello, {firstName}</span> : null}
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <div className="flex items-start gap-3 px-2 py-2">
            {settingsTo === "/candidate/settings" && userId ? <CandidateAvatar userId={userId} name={userName} className="size-9 shrink-0" fallbackClassName={avatarTone(userId)} /> : <Avatar className="size-9 shrink-0">
              <AvatarFallback className={cn("text-xs font-semibold", avatarTone(userId))}>{initials(userName) || "?"}</AvatarFallback>
            </Avatar>}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{userName}</p>
              {userEmail ? <p className="truncate text-xs text-muted-foreground">{userEmail}</p> : null}
              <span className="mt-1 inline-block max-w-full truncate rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">{workspaceLabel}{userRole && userRole !== workspaceLabel ? ` · ${userRole}` : ""}</span>
            </div>
          </div>
          <DropdownMenuSeparator />
          {profileLink ? (
            <DropdownMenuItem asChild>
              <Link to={profileLink.to}>
                {profileLink.label === "Company" ? <Building2 className="size-4" aria-hidden /> : <User className="size-4" aria-hidden />}
                {profileLink.label}
              </Link>
            </DropdownMenuItem>
          ) : null}
          {settingsTo ? (
            <DropdownMenuItem asChild>
              <Link to={settingsTo}>
                <Settings className="size-4" aria-hidden />
                Settings
              </Link>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem asChild>
            <Link to="/help"><HelpCircle className="size-4" aria-hidden />Help</Link>
          </DropdownMenuItem>
          {workspaces?.length ? (
            <>
              <DropdownMenuSeparator />
              {workspaces.map((w) => (
                <DropdownMenuItem key={String(w.to)} asChild>
                  <Link to={w.to}><ArrowLeftRight className="size-4" aria-hidden />Switch to {w.label} workspace</Link>
                </DropdownMenuItem>
              ))}
            </>
          ) : null}
          {onSignOut ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  onSignOut();
                }}
                disabled={!!signingOut}
                className="text-destructive focus:text-destructive"
              >
                {signingOut ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <LogOut className="size-4" aria-hidden />
                )}
                {signingOut ? "Signing out…" : "Sign out"}
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
