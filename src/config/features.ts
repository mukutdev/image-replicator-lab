/** Set true only for client demonstrations of unreleased screens. */
export const SHOW_UPCOMING = false;

export const UPCOMING_PATHS = new Set([
  "/candidate/whatsapp", "/employer/recruit", "/employer/clients", "/employer/team",
  "/admin/subscriptions", "/admin/featured", "/admin/alerts", "/admin/ai-content",
  "/admin/reports", "/admin/sensitive", "/admin/analytics", "/admin/prescreening",
]);

export function visibleNavigation<T extends { to: string; soon?: boolean }>(items: readonly T[], showUpcoming = SHOW_UPCOMING): T[] {
  return items.filter((item) => showUpcoming || (!item.soon && !UPCOMING_PATHS.has(item.to)));
}