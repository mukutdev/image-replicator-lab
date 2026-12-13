/**
 * Search-indexing switch (ON since launch, Dec 13, 2026). false = staging: every page is noindex/nofollow
 * and robots.txt blocks all crawlers. Flip to true at launch.
 * JSON-LD is emitted either way so it can be tested with Google's Rich Results Test.
 */
export const SEO_INDEXING = true;

/** Launch content for public/robots.txt (applied when SEO_INDEXING flips to true). */
export const ROBOTS_LAUNCH = `User-agent: *
Allow: /
Disallow: /employer/
Disallow: /admin/
Disallow: /candidate/
Disallow: /alerts/
Sitemap: https://gipkdgvikgcgrvajruoj.supabase.co/functions/v1/sitemap
`;

/** Staging content for public/robots.txt (current). */
export const ROBOTS_STAGING = `User-agent: *
Disallow: /
`;
