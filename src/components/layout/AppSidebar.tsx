import { Link, useRouterState } from "@tanstack/react-router";
import {
  Loader2,
  LogOut,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { SHOW_UPCOMING } from "@/config/features";
import { cn } from "@/lib/utils";
import {
  groupNavItems,
  initials,
  isExactPage,
  isPageActive,
  type DashboardNavItem,
  type NavTo,
  type ShellAction,
} from "./nav-types";

interface AppSidebarProps {
  items: DashboardNavItem[];
  workspaceLabel: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  primaryAction?: ShellAction | undefined;
  userName: string;
  userRole: string;
  settingsTo?: NavTo | undefined;
  onSignOut?: (() => void) | undefined;
  signingOut?: boolean | undefined;
}

/** Count pill: brand by default, red when the item needs attention. */
function CountPill({ item }: { item: DashboardNavItem }) {
  return (
    <span
      className={cn(
        "nums shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none",
        item.attention
          ? "bg-destructive text-destructive-foreground"
          : "bg-primary text-primary-foreground",
      )}
    >
      {item.badge}
    </span>
  );
}

function SidebarLink({ item, collapsed }: { item: DashboardNavItem; collapsed: boolean }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = isPageActive(pathname, String(item.to));
  const link = (
    <Link
      to={item.to}
      aria-label={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-8 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-ink",
        collapsed && "justify-center px-0",
        item.soon && "text-muted-foreground/70",
      )}
      activeProps={{
        className:
          "bg-brand-50 text-brand-700 hover:bg-brand-50 hover:text-brand-700 [&_svg]:text-brand-600",
      }}
      activeOptions={{ exact: isExactPage(String(item.to)) }}
    >
      <item.icon className="size-[18px] shrink-0" aria-hidden />
      {collapsed ? null : <span className="min-w-0 flex-1 truncate">{item.label}</span>}
      {collapsed ? (
        item.badge ? (
          <span
            className={cn(
              "absolute right-1 top-1 size-2 rounded-full",
              item.attention ? "bg-destructive" : "bg-primary",
            )}
            aria-hidden
          />
        ) : null
      ) : item.badge ? (
        <CountPill item={item} />
      ) : null}
      {collapsed || !SHOW_UPCOMING || !item.soon ? null : (
        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
          Soon
        </span>
      )}
    </Link>
  );

  const text = collapsed ? item.label : item.tooltip;
  if (!text) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={12}>{text}</TooltipContent>
    </Tooltip>
  );
}

/** White, pinned workspace menu: full width at 248px, icon rail at 72px. */
export function AppSidebar({
  items,
  workspaceLabel,
  collapsed,
  onToggleCollapsed,
  primaryAction,
  userName,
  userRole,
  settingsTo,
  onSignOut,
  signingOut,
}: AppSidebarProps) {
  const groups = groupNavItems(items);
  return (
    <TooltipProvider delayDuration={300}>
      <aside
        aria-label={`${workspaceLabel} menu`}
        className={cn(
          "sticky top-0 z-30 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex",
          collapsed ? "w-[72px]" : "w-[248px]",
        )}
      >
        <div
          className={cn(
            "flex items-center px-4 pt-3",
            collapsed ? "flex-col gap-2 px-2" : "gap-2",
          )}
        >
          <Link
            to="/"
            aria-label="JobsAnytime home"
            className={cn(
              "shrink-0 rounded-lg",
              collapsed && "flex h-8 w-8 justify-start overflow-hidden",
            )}
          >
            <BrandLogo className="h-6" />
          </Link>
          {collapsed ? null : (
            <span className="ml-auto shrink-0 rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
              {workspaceLabel}
            </span>
          )}
        </div>

        {primaryAction ? (
          <div className={cn("px-4 pt-2.5", collapsed && "px-3")}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  asChild
                  className={cn(
                    "h-9 w-full bg-emerald text-emerald-foreground hover:bg-emerald-hover",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <Link data-tour="post-job" to={primaryAction.to}>
                    <Plus className="size-[18px] shrink-0" aria-hidden />
                    {collapsed ? null : (
                      <span className="min-w-0 flex-1 truncate">{primaryAction.label}</span>
                    )}
                  </Link>
                </Button>
              </TooltipTrigger>
              {collapsed ? <TooltipContent side="right">{primaryAction.label}</TooltipContent> : null}
            </Tooltip>
          </div>
        ) : null}

        <nav
          data-tour="workspace-nav"
          aria-label="Workspace pages"
          className="min-h-0 flex-1 overflow-y-auto px-3 pb-2 pt-1.5"
        >
          {groups.map((group, gi) => (
            <div key={`g${gi}-${group.section ?? "top"}`} className={group.section ? "mt-3" : ""}>
              {group.section ? (
                collapsed ? (
                  <div className="mx-auto my-2 h-px w-6 bg-border" aria-hidden />
                ) : (
                  <p className="px-3 pb-0.5 text-[11px] leading-4 font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.section}
                  </p>
                )
              ) : null}
              <ul>
                {group.items.map((item) => (
                  <li key={String(item.to)}>
                    <SidebarLink item={item} collapsed={collapsed} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className={cn("flex items-center gap-1 border-t border-border p-1.5", collapsed && "flex-col")}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                className={cn(
                  "h-auto min-h-0 min-w-0 flex-1 justify-start gap-2 rounded-lg p-1.5 text-left hover:bg-surface-hover",
                  collapsed && "justify-center p-1",
                )}
                aria-label={`Account menu for ${userName}`}
              >
                <Avatar className="size-7 shrink-0">
                  <AvatarFallback className="bg-brand-50 text-xs font-semibold text-brand-700">
                    {initials(userName)}
                  </AvatarFallback>
                </Avatar>
                {collapsed ? null : (
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {userName}
                    </span>
                    <span className="block truncate text-xs font-normal text-muted-foreground">
                      {userRole}
                    </span>
                  </span>
                )}
                {collapsed ? null : (
                  <MoreHorizontal className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-56">
              {settingsTo ? (
                <DropdownMenuItem asChild>
                  <Link to={settingsTo}>
                    <Settings className="size-4" aria-hidden />
                    Settings
                  </Link>
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem asChild>
                <Link to="/help">
                  <MoreHorizontal className="size-4" aria-hidden />
                  Help
                </Link>
              </DropdownMenuItem>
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
        <div className="flex shrink-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onToggleCollapsed}
                aria-label={collapsed ? "Expand menu" : "Collapse menu"}
                aria-pressed={collapsed}
                className="size-8 text-muted-foreground"
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-[18px]" aria-hidden />
                ) : (
                  <PanelLeftClose className="size-[18px]" aria-hidden />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {collapsed ? "Expand menu" : "Collapse menu"}
            </TooltipContent>
          </Tooltip>
        </div>

        </div>
      </aside>
    </TooltipProvider>
  );
}
