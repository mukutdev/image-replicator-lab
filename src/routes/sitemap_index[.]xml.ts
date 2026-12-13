import { createFileRoute } from "@tanstack/react-router";
import { sitemapResponse } from "./sitemap[.]xml";

/** Old WordPress sitemap address (still listed in Google Search Console) → the same sitemap as /sitemap.xml. */
export const Route = createFileRoute("/sitemap_index.xml")({
  server: { handlers: { GET: () => sitemapResponse() } },
});
