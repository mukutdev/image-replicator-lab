import type { LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

export type NavTo = NonNullable<LinkProps["to"]>;

export interface DashboardNavItem {
  to: NavTo;
  label: string;
  icon: LucideIcon;
  /** Small count pill next to the label (hidden when 0/undefined). */
  badge?: number;
  /** Red pill instead of the brand pill: this item needs the user's attention. */
  attention?: boolean;
  soon?: boolean;
  section?: string;
  /** Short hover/focus hint. */
  tooltip?: string;
}

/** A palette quick action: one label, one destination. */
export interface ShellAction {
  to: NonNullable<LinkProps["to"]>;
  label: string;
  icon: LucideIcon;
}

export interface NavGroup {
  section: string | undefined;
  items: DashboardNavItem[];
}

/** Group consecutive items by their section so the sidebar and the palette stay in step. */
export function groupNavItems(items: readonly DashboardNavItem[]): NavGroup[] {
  const groups: NavGroup[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.section === item.section) last.items.push(item);
    else groups.push({ section: item.section, items: [item] });
  }
  return groups;
}

/** Two-letter avatar initials. */
export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** True when the nav path is the current page's own path (list pages stay active on children). */
export function isExactPage(path: string) {
  return path.split("/").length <= 2;
}

/** True when `pathname` is this item's page: exact for top-level pages, prefix for list children. */
export function isPageActive(pathname: string, to: string) {
  if (isExactPage(to)) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}
