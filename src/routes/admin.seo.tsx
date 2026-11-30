import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SeoEditor, type SeoTarget } from "@/components/admin/SeoEditor";
import { ListState } from "@/components/admin/LiveAdmin";
import { categoriesQuery } from "@/config/categories";
import { markets } from "@/mocks/markets";
import { SEO_DEFAULTS, categorySeoDefaults, locationSeoDefaults } from "@/lib/seo-pages";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/seo")({ head: () => pageHead("Admin · SEO", "Manage JobsAnytime page titles and descriptions."), component: Page });
function Page() {
  const tree = useQuery(categoriesQuery());
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const main: SeoTarget[] = Object.entries(SEO_DEFAULTS).map(([key, defaults]) => ({ key, defaults, path: key === "home" ? "/" : `/${key}`, label: key === "home" ? "Home" : key[0]?.toUpperCase() + key.slice(1) }));
  const categoryTargets: SeoTarget[] = (tree.data ?? []).flatMap(c => [
    { key: `category:${c.slug}`, label: c.name, path: `/jobs/category/${c.slug}`, defaults: categorySeoDefaults(c.name) },
    ...c.subcategories.map(s => ({ key: `category:${c.slug}/${s.slug}`, label: `${c.name} / ${s.name}`, path: `/jobs/category/${c.slug}/${s.slug}`, defaults: categorySeoDefaults(s.name, c.name) })),
  ]);
  const categoryTarget = categoryTargets.find(t => t.key === category);
  const market = markets.find(m => m.slug === location);
  return <PageContainer size="default" className="min-w-0 space-y-6"><PageHeader title="SEO" />
    <div data-tour="admin-seo-main">{main.map(target => <SeoEditor key={target.key} target={target} />)}</div>
    <section data-tour="admin-seo-categories" className="space-y-4"><h2 className="font-semibold">Category and subcategory pages</h2><ListState loading={tree.isLoading} error={tree.error} retry={tree.refetch} /><Select value={category} onValueChange={setCategory}><SelectTrigger aria-label="Category SEO page" className="w-full"><SelectValue placeholder="Choose a category or subcategory" /></SelectTrigger><SelectContent>{categoryTargets.map(t => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}</SelectContent></Select>{categoryTarget && <SeoEditor key={categoryTarget.key} target={categoryTarget} />}</section>
    <section data-tour="admin-seo-locations" className="space-y-4"><h2 className="font-semibold">Location pages</h2><Select value={location} onValueChange={setLocation}><SelectTrigger aria-label="Location SEO page" className="w-full"><SelectValue placeholder="Choose a location" /></SelectTrigger><SelectContent>{markets.map(m => <SelectItem key={m.slug} value={m.slug}>{m.name}, {m.state}</SelectItem>)}</SelectContent></Select>{market && <SeoEditor key={market.slug} target={{ key: `location:${market.slug}`, label: `Jobs in ${market.name}`, path: `/jobs/location/${market.slug}`, defaults: locationSeoDefaults(market.name) }} />}</section>
  </PageContainer>;
}