import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { PageTransition } from "@/components/motion/Motion";
import { cn } from "@/lib/utils";
import { AppSidebar } from "./AppSidebar";
import { AppTopBar } from "./AppTopBar";
import { MobileTabBar } from "./MobileTabBar";
import { ShellContext } from "./ShellContext";
import type { DashboardNavItem, NavTo, ShellAction } from "./nav-types";

export type { DashboardNavItem } from "./nav-types";

// Loaded only when opened, so the first paint stays small.
const WorkspaceCommandPalette = lazy(() =>
  import("./WorkspaceCommandPalette").then((m) => ({ default: m.WorkspaceCommandPalette })),
);
const MobileMoreSheet = lazy(() =>
  import("./MobileMoreSheet").then((m) => ({ default: m.MobileMoreSheet })),
);

const SIDEBAR_KEY = "ja:sidebar-collapsed";

interface DashboardLayoutProps {
  /** Short workspace name shown as the sidebar badge: "Employer", "Job seeker", "Admin". */
  workspaceLabel: string;
  navItems: DashboardNavItem[];
  userName: string;
  userRole: string;
  primaryAction?: ShellAction | undefined;
  notice?: ReactNode;
  /** Extra fixed control (e.g. help chat) rendered outside page transitions. */
  floating?: ReactNode;
  onSignOut?: (() => void) | undefined;
  signingOut?: boolean | undefined;
  /** Signed-in user; shows the live notification bell. */
  userId?: string;
  settingsTo?: NavTo | undefined;
  userEmail?: string | undefined;
  /** "Profile" (seeker) or "Company" (employer) link in the account menu. */
  profileLink?: { to: NavTo; label: string } | undefined;
  /** Other workspaces this person has a role for. */
  workspaces?: readonly { to: NavTo; label: string }[] | undefined;
  /** Phone bottom-tab shortcuts (4 paths); falls back to the first four menu items. */
  mobileTabs?: NavTo[] | undefined;
  /** Extra palette entries such as "Post a job" or "Upload resume". */
  quickActions?: ShellAction[] | undefined;
  className?: string;
  children: ReactNode;
}

function storedSidebarChoice(): boolean | null {
  try {
    const stored = localStorage.getItem(SIDEBAR_KEY);
    if (stored === "1") return true;
    if (stored === "0") return false;
  } catch {
    // Storage unavailable (private mode): fall back to the width default.
  }
  return null;
}

/** Shared workspace chrome: white pinned menu, 64px top bar, phone tabs. */
export function DashboardLayout({
  workspaceLabel,
  navItems,
  userName,
  userRole,
  primaryAction,
  notice,
  onSignOut,
  signingOut,
  userId,
  settingsTo,
  userEmail,
  profileLink,
  workspaces,
  mobileTabs,
  quickActions,
  className,
  children,
  floating,
}: DashboardLayoutProps) {
  const path = useLocation({ select: (l) => l.pathname });
  const [collapsed, setCollapsed] = useState(
    () => storedSidebarChoice() ?? (typeof window !== "undefined" ? window.innerWidth < 1280 : false),
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [published, setPublished] = useState<{ path: string; title: string } | null>(null);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      } catch {
        // Remembering the choice is a nicety, never a requirement.
      }
      return next;
    });
  }, []);

  const publishTitle = useCallback(
    (title: string) => setPublished({ path, title }),
    [path],
  );
  const openPalette = useCallback(() => setPaletteOpen(true), []);
  const shell = useMemo(() => ({ publishTitle, openPalette }), [publishTitle, openPalette]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const rootPath = `/${path.split("/")[1] ?? ""}`;
  const exactItem = navItems.find((item) => String(item.to) === path);
  const parentPath = navItems
    .map((item) => String(item.to))
    .filter((to) => to !== path && to !== rootPath && path.startsWith(`${to}/`))
    .sort((a, b) => b.length - a.length)[0];
  const parentItem = parentPath
    ? navItems.find((item) => String(item.to) === parentPath)
    : undefined;
  const pageTitle =
    published?.path === path
      ? published.title
      : (exactItem?.label ?? parentItem?.label ?? workspaceLabel);

  const tabs = (mobileTabs ?? navItems.slice(0, 4).map((item) => item.to))
    .map((to) => navItems.find((item) => String(item.to) === String(to)))
    .filter((item): item is DashboardNavItem => Boolean(item));

  return (
    <ShellContext.Provider value={shell}>
      <div className={cn("min-h-screen bg-background lg:flex", className)}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-overlay"
        >
          Skip to content
        </a>

        <AppSidebar
          items={navItems}
          workspaceLabel={workspaceLabel}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          primaryAction={primaryAction}
          userName={userName}
          userRole={userRole}
          settingsTo={settingsTo}
          onSignOut={onSignOut}
          signingOut={signingOut}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <AppTopBar
            workspaceLabel={workspaceLabel}
            pageTitle={pageTitle}
            parentLabel={parentItem?.label}
            sectionLabel={(exactItem ?? parentItem)?.section}
            onOpenPalette={openPalette}
            userId={userId}
            userName={userName}
            userRole={userRole}
            settingsTo={settingsTo}
            userEmail={userEmail}
            profileLink={profileLink}
            workspaces={workspaces}
            onSignOut={onSignOut}
            signingOut={signingOut}
          />
          {notice}

          <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 pb-28 outline-none lg:pb-10">
            <PageTransition>{children}</PageTransition>
          </main>
        </div>

        {primaryAction ? (
          <Link
            to={primaryAction.to}
            aria-label={primaryAction.label}
            className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-40 flex size-14 items-center justify-center rounded-full bg-emerald text-emerald-foreground shadow-overlay transition-colors hover:bg-emerald-hover lg:hidden"
          >
            <Plus className="size-6" aria-hidden />
          </Link>
        ) : null}

        {floating}

        {/* Screening interviews are a focused, full-screen flow on phones: no tab bar. */}
        {tabs.length && !path.startsWith("/candidate/interview/") ? (
          <MobileTabBar tabs={tabs} onOpenMore={() => setMoreOpen(true)} />
        ) : null}

        {moreOpen ? (
          <Suspense fallback={null}>
            <MobileMoreSheet
              open={moreOpen}
              onOpenChange={setMoreOpen}
              items={navItems}
              workspaceLabel={workspaceLabel}
              userName={userName}
              userRole={userRole}
              settingsTo={settingsTo}
              onSignOut={onSignOut}
              signingOut={signingOut}
            />
          </Suspense>
        ) : null}

        {paletteOpen ? (
          <Suspense fallback={null}>
            <WorkspaceCommandPalette
              open={paletteOpen}
              onOpenChange={setPaletteOpen}
              items={navItems}
              quickActions={quickActions}
              workspaceLabel={workspaceLabel}
            />
          </Suspense>
        ) : null}
      </div>
    </ShellContext.Provider>
  );
}
