import { createFileRoute } from "@tanstack/react-router";

/**
 * /sitemap.xml on the site's own domain (Google Search Console only accepts sitemaps inside the property).
 * Streams the sitemap edge function, which lists every public page and live job with the SITE_URL secret's address.
 */
const SITEMAP_FN = "https://gipkdgvikgcgrvajruoj.supabase.co/functions/v1/sitemap";

export async function sitemapResponse() {
  const res = await fetch(SITEMAP_FN, { headers: { accept: "application/xml" } });
  if (!res.ok) return new Response("Sitemap unavailable", { status: 502 });
  return new Response(await res.text(), {
    status: 200,
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: () => sitemapResponse() } },
});
