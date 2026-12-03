import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog, fmtDate } from "@/components/admin/AdminKit";
import { ListState, useAdminAction, useAdminId } from "@/components/admin/LiveAdmin";
import { adminPricesQuery, priceHistoryQuery, adminRpc, dollarsToCents } from "@/lib/admin-rpc";
import { loadPrices, usePricing } from "@/config/plans";
import { formatCents } from "@/lib/payments";
import { pageHead } from "@/lib/seo";
import { PlanLimits } from "@/components/admin/PlanLimits";
export const Route = createFileRoute("/admin/pricing")({ head: () => pageHead("Admin · Pricing", "Live prices and the recorded history of pricing changes."), component: Page });
type Price = Awaited<ReturnType<typeof adminRpc<"admin_prices">>>[number];
const group = (r: Price) => r.kind === "credits" ? "Interview credit" : r.key.startsWith("post_") ? "Job posts" : r.key.startsWith("pack_") ? "Packs" : ["employer_monthly", "recruiter_pro", "recruiter_agency"].includes(r.key) ? "Monthly plans" : r.key.startsWith("addon_") ? "Add-ons" : "Extra interviews";
/** Pack size (3, 5, 10…) when the admin row carries it. */
const qty = (r: Price) => (r as Price & { quantity?: number | null }).quantity ?? null;
function Page() {
 const id = useAdminId(), prices = useQuery(adminPricesQuery(id)), history = useQuery(priceHistoryQuery(id));
 return <PageContainer size="default" className="space-y-6"><PageHeader title="Pricing" description="Live prices, plan limits and the history of price changes." /><ListState loading={prices.isLoading} error={prices.error} retry={prices.refetch} />{["Job posts", "Packs", "Monthly plans", "Add-ons", "Extra interviews", "Interview credit"].map(kind => { const rows = (prices.data ?? []).filter(r => group(r) === kind).sort((a,b) => a.sort_order-b.sort_order || (qty(a) ?? 0)-(qty(b) ?? 0)); return !rows.length ? null : <section data-tour="admin-price-group" key={kind}><h2 className="mb-3 font-semibold text-ink">{kind}</h2><div className="divide-y divide-border border-y border-border">{rows.map(r => <PriceRow key={`${r.key}-${r.cents}`} row={r} />)}</div></section>; })}{prices.data?.length === 0 && <p className="text-muted-foreground">No prices are configured.</p>}<div data-tour="admin-plan-limits"><PlanLimits userId={id} /></div><section data-tour="admin-price-history"><h2 className="mb-3 font-semibold text-ink">Recent changes</h2><ListState loading={history.isLoading} error={history.error} retry={history.refetch} /><ul className="divide-y divide-border">{history.data?.map((r,i) => <li key={`${r.created_at}-${r.key}-${i}`} className="py-3 text-sm"><p>{r.label}: {formatCents(r.from_cents)} → {formatCents(r.to_cents)}</p><p className="text-xs text-muted-foreground">{fmtDate(r.created_at)} · {r.changed_by || "Admin"}</p></li>)}</ul>{history.data?.length === 0 && <p className="text-sm text-muted-foreground">No price changes yet.</p>}</section></PageContainer>;
}
function PriceRow({ row }: { row: Price }) {
 const p = usePricing(), qc = useQueryClient(), action = useAdminAction(), [value,setValue] = useState((row.cents/100).toFixed(2)), [confirm,setConfirm] = useState(false);
 const dollars = Number(value), valid = value.trim() !== "" && Number.isFinite(dollars) && dollars >= 0, changed = valid && Math.round(dollars*100) !== row.cents;
 const includes = row.key === "post_standard" ? p.posts.standard.includes : row.key === "post_featured" ? p.posts.featured.includes : row.key.startsWith("pack_") ? [`${qty(row) ?? p.pack.posts} ${p.posts.standard.name} posts · never expires`] : p.monthly.find(x => x.id === row.key)?.includes ?? (row.key === "extra_video_5" ? ["5 extra video interviews"] : []);
 const save = () => action.run(async () => { await adminRpc("admin_set_price", { _key: row.key, _cents: dollarsToCents(value) }); await qc.invalidateQueries({ queryKey: ["public", "prices"] }); await loadPrices(qc); }, "Price saved.");
 return <div className="flex flex-col items-start justify-between gap-4 py-4 sm:flex-row"><div className="min-w-0 flex-1"><h3 className="font-medium text-ink">{row.label}</h3><p className="mt-1 text-sm text-muted-foreground">{row.note}</p><span className={`mt-2 inline-block rounded px-2 py-1 text-xs ${row.charged_at_checkout ? "bg-match-strong text-match-strong-foreground" : "bg-muted text-muted-foreground"}`}>{row.charged_at_checkout ? "Charged at checkout" : "Shown on pricing page"}</span><p className="mt-2 text-xs text-muted-foreground">{row.updated_at && row.updated_by_name ? `Last changed ${fmtDate(row.updated_at)} by ${row.updated_by_name}` : "Not changed yet"}</p>{includes.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{includes.join(" · ")}</p>}</div><div className="flex shrink-0 items-center gap-2"><label className="flex items-center gap-1 text-sm">$<Input className="w-28 tabular-nums" aria-label={`${row.label} dollars`} type="number" min="0" step="0.01" value={value} onChange={e => setValue(e.target.value)} disabled={action.pending} /></label><Button loading={action.pending} disabled={!changed} onClick={() => row.charged_at_checkout ? setConfirm(true) : void save().catch(() => {})}>Save</Button></div><ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Confirm price change" description={`New employers will pay ${formatCents(Math.round(dollars*100))} for a ${row.label} from now on. Checkouts already started keep the old price.`} confirmLabel="Save price" onConfirm={save} /></div>;
}
