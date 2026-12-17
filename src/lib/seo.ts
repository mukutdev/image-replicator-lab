export function pageHead(title: string, description: string) {
  // Never "… — JobsAnytime — JobsAnytime" (Dec 17 SEO fix).
  const full = /JobsAnytime/.test(title) ? title : `${title} — JobsAnytime`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
