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
  /** Shown only when this returns true for the current account (sidebar, More sheet and palette alike). */
  visible?: (ctx: NavContext) => boolean;
}

/** What decides which menu items a person sees. */
export interface NavContext {
  roles: readonly string[];
  accountType?: string | null | undefined;
  hasCompany?: boolean | undefined;
  referralsEnabled?: boolean | undefined;
  whatsappLive?: boolean | undefined;
  /** Employer team role; undefined while loading. Members don't see Billing. */
  teamRole?: "owner" | "member" | null | undefined;
}

/** Drop items whose visible() rule says no, then attach live counts (0 → no badge). */
export function buildNav<T extends DashboardNavItem>(items: readonly T[], ctx: NavContext, badges: Partial<Record<string, number | undefined>> = {}): T[] {
  return items.filter((i) => !i.visible || i.visible(ctx)).map((i) => {
    const { badge: _old, ...rest } = i;
    const n = badges[String(i.to)];
    return (n && n > 0 ? { ...rest, badge: n } : rest) as T;
  });
}

/** Other workspaces this person can switch to (never one they don't have). */
export const WORKSPACES = [
  { role: "employer", to: "/employer", label: "Employer" },
  { role: "admin", to: "/admin", label: "Admin" },
  { role: "candidate", to: "/candidate", label: "Job seeker" },
] as const;
export const otherWorkspaces = (roles: readonly string[], current: string) => WORKSPACES.filter((w) => w.role !== current && roles.includes(w.role));

/** Stable soft avatar colour from the user id. */
const AVATAR_TONES = ["bg-brand-50 text-brand-700", "bg-info-bg text-info-fg", "bg-success-bg text-success-fg", "bg-warning-bg text-warning-fg", "bg-muted text-ink"];
export function avatarTone(seed: string | undefined) {
  let h = 0;
  for (const c of seed ?? "") h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length]!;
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

/** First name in full up to 16 characters; only longer names are cut with an ellipsis. */
export function shortFirstName(name: string | null | undefined, max = 16): string {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return first.length > max ? `${first.slice(0, max - 1)}…` : first;
}
