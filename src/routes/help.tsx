import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SUPPORT_EMAIL } from "@/config/settings";
import { useSessionInfo } from "@/lib/auth";
import { visibleFaqs } from "@/lib/help-faqs";
import { groupByAudience, helpArticlesQuery } from "@/lib/help-articles";
import { HelpSearchBox } from "@/components/jobsanytime/HelpSuggestions";
import { Skeleton } from "@/components/ui/skeleton";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";
export const Route = createFileRoute("/help")({ loader: async ({ context }) => { await context.queryClient.prefetchQuery(helpArticlesQuery()); return context.queryClient.ensureQueryData(seoPageQuery("help")); }, head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["help"] ?? { title: "Help", description: "JobsAnytime help." }, "/help"), errorComponent: PublicRouteError, notFoundComponent: PublicRouteNotFound, component: HelpPage });
function HelpPage() {
  const { data: session } = useSessionInfo();
  const articles = useQuery(helpArticlesQuery());
  // E45: the knowledge base replaces the old FAQ list; admin-only answers stay for admins.
  const adminFaqs = visibleFaqs(session?.roles).filter((g) => "adminOnly" in g && g.adminOnly);
  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold text-ink">Help</h1>
        <HelpSearchBox />
        {articles.isLoading ? <div className="space-y-2"><Skeleton className="h-6 w-40" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div> : null}
        {articles.error ? <p className="text-sm text-destructive">Couldn't load help articles. Please refresh the page.</p> : null}
        {groupByAudience(articles.data ?? []).map((g) => (
          <section key={g.id}>
            <h2 className="mb-3 text-xl font-semibold text-ink">{g.label}</h2>
            <ul className="divide-y divide-border border-y border-border">
              {g.items.map((a) => (
                <li key={a.slug}>
                  <Link to="/help/$slug" params={{ slug: a.slug }} className="flex items-center justify-between gap-4 py-4 text-left hover:underline">
                    <span><span className="block font-medium text-ink">{a.title}</span><span className="block text-sm text-muted-foreground">{a.summary}</span></span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {adminFaqs.map(group => <section key={group.role}><h2 className="mb-3 text-xl font-semibold text-ink">{group.role}</h2><div className="divide-y divide-border border-y border-border">{group.items.map(([question, answer]) => <details key={question} className="group"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-medium text-ink hover:underline [&::-webkit-details-marker]:hidden">{question}<ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden /></summary><p className="pb-4 text-sm leading-relaxed text-muted-foreground">{answer}</p></details>)}</div></section>)}
        <section className="border-t border-border pt-6"><h2 className="font-semibold text-ink">Contact support</h2><a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 inline-block break-all text-primary hover:underline">{SUPPORT_EMAIL}</a></section>
      </div>
    </PublicLayout>
  );
}
