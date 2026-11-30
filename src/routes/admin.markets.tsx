import { SHOW_UPCOMING } from "@/config/features";
import { PageContainer } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { markets } from "@/mocks/markets";
import { listLiveFacets } from "@/lib/db/jobs";
import { pageHead } from "@/lib/seo";
import { countLabel } from "@/lib/admin-display";
import { ListState } from "@/components/admin/LiveAdmin";
export const Route = createFileRoute("/admin/markets")({ head: () => pageHead("Admin · Markets", "Configured communities and live non-sample job counts."), component: AdminMarkets });
function AdminMarkets() {
  const facets = useQuery({ queryKey: ["public-facets"], queryFn: listLiveFacets });
  return <PageContainer size="default" className="space-y-6"><PageHeader title="Markets" description="Configured communities · read-only" /><ListState loading={facets.isLoading} error={facets.error} retry={facets.refetch} />{SHOW_UPCOMING ? <p className="text-sm text-muted-foreground">WhatsApp alerts coming soon</p> : null}<ul data-tour="admin-market-list" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{markets.map((m) => <li key={m.slug} className="rounded-lg border border-border p-4"><p className="font-semibold text-ink">{m.name}</p><p className="text-xs text-muted-foreground">ZIPs: {m.zips.join(", ")}</p><p className="mt-2 text-sm text-muted-foreground">{facets.data ? countLabel(facets.data.markets[m.slug] ?? 0, "live job") : "—"}</p></li>)}</ul></PageContainer>;
}
