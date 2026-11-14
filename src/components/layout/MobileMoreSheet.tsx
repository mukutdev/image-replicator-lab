import { Link } from "@tanstack/react-router";
import { CircleHelp, Loader2, LogOut, Settings } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { SHOW_UPCOMING } from "@/config/features";
import { cn } from "@/lib/utils";
import { groupNavItems, isExactPage, type DashboardNavItem, type NavTo } from "./nav-types";

interface MobileMoreSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: DashboardNavItem[];
  workspaceLabel: string;
  userName: string;
  userRole: string;
  settingsTo?: NavTo | undefined;
  onSignOut?: (() => void) | undefined;
  signingOut?: boolean | undefined;
}

/** Phone "More" sheet: the whole grouped menu plus the account items. */
export function MobileMoreSheet({
  open,
  onOpenChange,
  items,
  workspaceLabel,
  userName,
  userRole,
  settingsTo,
  onSignOut,
  signingOut,
}: MobileMoreSheetProps) {
  const close = () => onOpenChange(false);
  // The menu already lists Settings for every workspace, so the account block only adds it when missing.
  const settingsAlreadyListed =
    !settingsTo || items.some((item) => String(item.to) === String(settingsTo));
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-2xl p-0 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="border-b border-border px-4 py-4 text-left">
          <SheetTitle className="text-base font-semibold text-ink">{workspaceLabel}</SheetTitle>
          <SheetDescription className="truncate text-xs text-muted-foreground">
            {userName} · {userRole}
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 py-2">
          {groupNavItems(items).map((group, gi) => (
            <div key={`g${gi}-${group.section ?? "top"}`} className="py-2">
              {group.section ? (
                <p className="px-1 pb-1 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.section}
                </p>
              ) : null}
              <ul className="space-y-1">
                {group.items.map((item) => (
                  <li key={String(item.to)}>
                    <SheetClose asChild>
                      <Link
                        to={item.to}
                        onClick={close}
                        className={cn(
                          "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink transition-colors hover:bg-surface-hover",
                          item.soon && "text-muted-foreground/70",
                        )}
                        activeProps={{ className: "bg-brand-50 text-brand-700" }}
                        activeOptions={{ exact: isExactPage(String(item.to)) }}
                      >
                        <item.icon className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {SHOW_UPCOMING && item.soon ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            Soon
                          </span>
                        ) : null}
                        {item.badge ? (
                          <span
                            className={cn(
                              "nums rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none",
                              item.attention
                                ? "bg-destructive text-destructive-foreground"
                                : "bg-primary text-primary-foreground",
                            )}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </Link>
                    </SheetClose>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="mt-2 border-t border-border pt-3">
            {settingsAlreadyListed ? null : (
              <>
                <p className="px-1 pb-1 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Account
                </p>
                <ul className="space-y-1">
                  <li>
                    <SheetClose asChild>
                      <Link
                        to={settingsTo}
                        onClick={close}
                        className="flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink hover:bg-surface-hover"
                      >
                        <Settings className="size-[18px] text-muted-foreground" aria-hidden />
                        Settings
                      </Link>
                    </SheetClose>
                  </li>
                </ul>
              </>
            )}
            <ul className={cn("space-y-1", settingsAlreadyListed && "pt-1")}>
              <li>
                <SheetClose asChild>
                  <Link
                    to="/help"
                    onClick={close}
                    className="flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink hover:bg-surface-hover"
                  >
                    <CircleHelp className="size-[18px] text-muted-foreground" aria-hidden />
                    Help
                  </Link>
                </SheetClose>
              </li>
            </ul>
            {onSignOut ? (
              <Button
                type="button"
                variant="outline"
                className="mt-3 w-full text-destructive hover:text-destructive"
                onClick={onSignOut}
                disabled={signingOut}
              >
                {signingOut ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <LogOut className="size-4" aria-hidden />
                )}
                {signingOut ? "Signing out…" : "Sign out"}
              </Button>
            ) : null}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
