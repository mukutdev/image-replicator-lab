import { Fragment } from "react";
import { SHOW_UPCOMING } from "@/config/features";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Link, type LinkProps } from "@tanstack/react-router";
import { Bell, Loader2, LogOut, Plus, Settings } from "lucide-react";
import { PageTransition } from "@/components/motion/Motion";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/layout/BrandLogo";

export interface DashboardNavItem {
  to: NonNullable<LinkProps["to"]>;
  label: string;
  icon: LucideIcon;
  /** Small count pill next to the label (hidden when 0/undefined). */
  badge?: number;
  soon?: boolean;
  section?: string;
}

interface DashboardLayoutProps {
  title: string;
  navItems: DashboardNavItem[];
  userName: string;
  userRole: string;
  primaryAction?: { to: NonNullable<LinkProps["to"]>; label: string } | undefined;
  notice?: ReactNode;
  onSignOut?: (() => void) | undefined;
  signingOut?: boolean | undefined;
  notificationCount?: number;
  notificationTo?: NonNullable<LinkProps["to"]>;
  settingsTo?: NonNullable<LinkProps["to"]>;
  children: ReactNode;
}

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
}

export function DashboardLayout({
  title,
  navItems,
  userName,
  userRole,
  primaryAction,
  notice,
  onSignOut,
  signingOut,
  notificationCount = 0,
  notificationTo,
  settingsTo,
  children,
}: DashboardLayoutProps) {
  return (
    <div className="min-h-screen bg-background lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar px-4 py-6 lg:flex">
        <Link to="/" className="px-2" aria-label="JobsAnytime home">
          <BrandLogo variant="dark" className="h-8" />
        </Link>
        <p className="mt-1 px-2 text-xs uppercase tracking-wide text-sidebar-foreground/60">
          {title}
        </p>
        {primaryAction ? (
          <Link
            to={primaryAction.to}
            className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-emerald px-4 py-2.5 text-sm font-semibold text-emerald-foreground transition-colors hover:bg-emerald-hover"
          >
            <Plus className="size-5" aria-hidden />
            {primaryAction.label}
          </Link>
        ) : null}
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {navItems.map((item, index) => (
            <Fragment key={item.to}>
            {item.section && item.section !== navItems[index - 1]?.section ? <p className="mt-4 px-3 pb-1 text-xs font-semibold uppercase text-sidebar-foreground/60">{item.section}</p> : null}
            <Link
              key={item.to}
              to={item.to}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-sidebar-foreground/10 ${item.soon ? "text-sidebar-foreground/45" : "text-sidebar-foreground/75 hover:text-sidebar-foreground"}`}
              activeProps={{
                className: "bg-sidebar-foreground/10 text-sidebar-foreground font-semibold",
              }}
              activeOptions={{ exact: String(item.to).split("/").length <= 2 }}
            >
              <item.icon className="size-5" aria-hidden />
              <span className="flex-1 truncate">{item.label}</span>
              {SHOW_UPCOMING && item.soon ? <span className="rounded bg-sidebar-foreground/10 px-1.5 py-0.5 text-[10px]">Soon</span> : null}
              {item.badge ? (
                <span className="nums rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">{item.badge}</span>
              ) : null}
            </Link>
            </Fragment>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-6">
          <div className="min-w-0">
            <p className="lg:hidden">
              <BrandLogo className="h-7" />
            </p>
            <p className="hidden truncate text-sm text-muted-foreground lg:block">{title}</p>
          </div>
          <div className="flex items-center gap-3">
            {settingsTo ? <Button asChild variant="ghost" size="icon" className="size-11" title="Account settings"><Link to={settingsTo} aria-label="Account settings"><Settings className="size-5" /></Link></Button> : null}
            {notificationTo ? <Button
              variant="ghost" size="icon" asChild={!!notificationTo}
              aria-label="Notifications"
              className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-ink"
            >
              {notificationTo ? <Link to={notificationTo} aria-label="Notifications"><Bell className="size-5" aria-hidden />{notificationCount > 0 ? <span className="nums absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">{notificationCount}</span> : null}</Link> : <>
              <Bell className="size-5" aria-hidden />
              {notificationCount > 0 ? (
                <span className="nums absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                  {notificationCount}
                </span>
              ) : null}
              </>}
            </Button> : null}
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" className="h-auto min-w-0 p-1" aria-label="User menu"><div className="flex items-center gap-2">
              <Avatar className="size-9">
                <AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">
                  {initials(userName)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden sm:block">
                <p className="max-w-40 truncate text-sm font-semibold text-ink">{userName}</p>
                <p className="text-xs text-muted-foreground">{userRole}</p>
              </div>
            </div></Button></DropdownMenuTrigger><DropdownMenuContent align="end">{settingsTo ? <DropdownMenuItem asChild><Link to={settingsTo}>Settings</Link></DropdownMenuItem> : null}<DropdownMenuItem asChild><Link to="/help">Help</Link></DropdownMenuItem><div className="px-2 py-1 lg:hidden">{navItems.map(item => <DropdownMenuItem key={item.to} asChild><Link to={item.to}>{item.label}</Link></DropdownMenuItem>)}</div></DropdownMenuContent></DropdownMenu>
            {onSignOut ? (
              <Button variant="ghost" type="button" onClick={onSignOut} disabled={signingOut} aria-label={signingOut ? "Signing you out" : "Sign out"}
                className="flex items-center gap-2 rounded-lg p-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-ink disabled:cursor-wait">
                {signingOut ? <><Loader2 className="size-5 animate-spin" aria-hidden /><span className="hidden sm:inline">Signing you out…</span></> : <LogOut className="size-5" aria-hidden />}
              </Button>
            ) : null}
          </div>
        </header>
        {notice}

        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-10"><PageTransition>{children}</PageTransition></main>
      </div>

      {primaryAction ? (
        <Link
          to={primaryAction.to}
          aria-label={primaryAction.label}
          className="fixed bottom-20 right-4 z-40 flex size-14 items-center justify-center rounded-full bg-emerald text-emerald-foreground shadow-lg transition-colors hover:bg-emerald-hover lg:hidden"
        >
          <Plus className="size-6" aria-hidden />
        </Link>
      ) : null}

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface lg:hidden">
        {navItems.slice(0, 5).map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="relative flex flex-1 flex-col min-w-0 items-center gap-1 px-1 py-2 text-center text-[11px] font-medium text-muted-foreground"
            activeProps={{ className: "text-primary" }}
            activeOptions={{ exact: String(item.to).split("/").length <= 2 }}
          >
            <span className="relative">
              <item.icon className="size-5" aria-hidden />
              {item.badge ? (
                <span className="nums absolute -right-2 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">{item.badge}</span>
              ) : null}
            </span>
            {item.label}
            {SHOW_UPCOMING && item.soon ? <span className="text-[10px] text-muted-foreground">Soon</span> : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
