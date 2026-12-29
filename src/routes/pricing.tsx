import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { PRICING, publicPricesQuery, usePricing } from "@/config/plans";
import { GUEST_POST_PATH } from "@/lib/hiring-path";
import { pageHead } from "@/lib/seo";
import { canonicalUrl } from "@/config/site";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";

/** Aron #13 (Dec 29): /pricing is a real price list (it used to forward to the price-free employers page).
 *  Every price, name and "includes" line comes from Admin → Pricing / plans, loaded on the server for the first HTML. */
export const Route = createFileRoute("/pricing")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicPricesQuery()),
  head: () => {
    const h = pageHead("Pricing — Post a Job", "Post a job free, or reach 30,000+ job seekers on WhatsApp and email with a paid post, a post pack or a monthly plan.");
    return { ...h, links: [...((h as { links?: unknown[] }).links ?? []), { rel: "canonical", href: canonicalUrl("/pricing") }] } as typeof h;
  },
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: PricingPage,
});

type Row = { key: string; label?: string | null; cents: number; includes?: string[] | null; quantity?: number | null };
const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: cents % 100 ? 2 : 0 })}`;
const POSTS = ["post_standard", "post_featured", "post_bomb"] as const;
const PACKS = ["pack_3", "pack_5", "pack_10"] as const;

function Card({ title, price, per, items, highlight }: { title: string; price: string; per?: string | undefined; items: string[]; highlight?: boolean | undefined }) {
  return (
    <div className={`flex flex-col rounded-2xl border bg-surface p-6 ${highlight ? "border-primary shadow-sm" : "border-border"}`}>
      <h3 className="font-semibold text-ink">{title}</h3>
      <p className="mt-2"><span className="nums text-3xl font-bold text-ink">{price}</span>{per ? <span className="ml-1 text-sm text-muted-foreground">{per}</span> : null}</p>
      <ul className="mt-4 flex-1 space-y-2 text-sm text-foreground">
        {items.map((i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /><span>{i}</span></li>)}
      </ul>
    </div>
  );
}

function PricingPage() {
  const pricing = usePricing();
  const q = useQuery(publicPricesQuery());
  const rows = (q.data ?? []) as Row[];
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const posts = POSTS.map((k) => byKey.get(k)).filter((r): r is Row => !!r && r.cents > 0);
  const packs = PACKS.map((k) => byKey.get(k)).filter((r): r is Row => !!r && r.cents > 0);
  const plans = pricing.monthly.filter((p) => p.price > 0 && p.name);
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6">
        <PageHeader eyebrow="Pricing" title="Simple pricing for every hire" description="Start free. Pay only when you want your job on WhatsApp and email too. 10% of our profits go to TorahAnytime." />

        <section aria-labelledby="posts" className="space-y-4">
          <h2 id="posts" className="text-xl font-bold text-ink">Single job posts</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card title={PRICING.posts.free.name} price="Free" items={["Website listing only — no WhatsApp or email", "30 days on the website", "Salary range shown", "One free post every 6 months"]} />
            {posts.map((r, i) => <Card key={r.key} title={r.label ?? ""} price={money(r.cents)} per="per post" items={(r.includes ?? []).filter(Boolean)} highlight={i === 1} />)}
          </div>
        </section>

        {packs.length ? (
          <section aria-labelledby="packs" className="space-y-4">
            <h2 id="packs" className="text-xl font-bold text-ink">Post packs</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {packs.map((r) => <Card key={r.key} title={r.label ?? ""} price={money(r.cents)} per={r.quantity ? `${money(Math.round(r.cents / r.quantity))} a post` : undefined} items={(r.includes ?? []).filter(Boolean)} />)}
            </div>
          </section>
        ) : null}

        {plans.length ? (
          <section aria-labelledby="plans" className="space-y-4">
            <h2 id="plans" className="text-xl font-bold text-ink">Monthly plans</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {plans.map((p) => <Card key={p.id} title={p.name} price={money(Math.round(p.price * 100))} per="a month" items={p.includes} />)}
            </div>
          </section>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-6">
          <p className="flex-1 text-sm text-ink">Not sure which to pick? Write your post first. You choose how to post on the last step.</p>
          <Button asChild><Link to={GUEST_POST_PATH}>Post your job</Link></Button>
          <Button asChild variant="outline"><Link to="/help">Questions? Visit Help</Link></Button>
        </div>
      </div>
    </PublicLayout>
  );
}
