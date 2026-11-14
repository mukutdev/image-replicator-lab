import { Link, useRouterState } from "@tanstack/react-router";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { isExactPage, isPageActive, type DashboardNavItem } from "./nav-types";

interface MobileTabBarProps {
  tabs: DashboardNavItem[];
  onOpenMore: () => void;
}

/** Phone navigation: four shortcuts plus a full-menu sheet. */
export function MobileTabBar({ tabs, onOpenMore }: MobileTabBarProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav
      aria-label="Workspace sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="flex items-stretch">
        {tabs.map((item) => (
          <Link
            key={String(item.to)}
            to={item.to}
            aria-current={isPageActive(pathname, String(item.to)) ? "page" : undefined}
            className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-ink"
            activeProps={{ className: "text-primary" }}
            activeOptions={{ exact: isExactPage(String(item.to)) }}
          >
            <span className="relative">
              <item.icon className="size-5" aria-hidden />
              {item.badge ? (
                <span
                  className={cn(
                    "nums absolute -right-2 -top-1 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold",
                    item.attention
                      ? "bg-destructive text-destructive-foreground"
                      : "bg-primary text-primary-foreground",
                  )}
                >
                  {item.badge}
                </span>
              ) : null}
            </span>
            <span className="max-w-full truncate">{item.label}</span>
          </Link>
        ))}
        <button
          type="button"
          onClick={onOpenMore}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-ink"
        >
          <MoreHorizontal className="size-5" aria-hidden />
          <span>More</span>
        </button>
      </div>
    </nav>
  );
}
