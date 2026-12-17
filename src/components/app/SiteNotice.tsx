import { SITE_NOTICE } from "@/config/site-notice";

/** One-line site-wide notice (text in src/config/site-notice.ts; empty = hidden). */
export function SiteNotice() {
  if (!SITE_NOTICE) return null;
  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-900">
      {SITE_NOTICE}
    </div>
  );
}
