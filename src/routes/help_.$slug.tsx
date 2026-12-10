import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";
import { HelpSearchBox } from "@/components/jobsanytime/HelpSuggestions";
import { SUPPORT_EMAIL } from "@/config/settings";
import { helpArticleQuery, HELP_AUDIENCES } from "@/lib/help-articles";
import { parseLegalDoc } from "@/lib/legal-doc";
import { pageHead } from "@/lib/seo";

/** E45 knowledge base article: /help/<slug>. Body uses the same simple text format as the legal pages. */
export const Route = createFileRoute("/help_/$slug")({
  loader: async ({ context, params }) => {
    const a = await context.queryClient.ensureQueryData(helpArticleQuery(params.slug));
    if (!a) throw notFound();
    return { title: a.title, summary: a.summary };
  },
  head: ({ loaderData }) => pageHead(loaderData ? `${loaderData.title} · Help` : "Help", loaderData?.summary ?? "JobsAnytime help article."),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: ArticlePage,
});

function ArticlePage() {
  const { slug } = Route.useParams();
  const { data: a } = useSuspenseQuery(helpArticleQuery(slug));
  if (!a) return null;
  const doc = parseLegalDoc(a.body);
  const audience = HELP_AUDIENCES.find((x) => x.id === a.audience)?.label;
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link to="/help" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><ArrowLeft className="size-4" aria-hidden />All help articles</Link>
        {audience ? <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{audience}</p> : null}
        <h1 className="mt-1 text-3xl font-bold text-ink">{a.title}</h1>
        {a.summary ? <p className="mt-2 text-lg text-muted-foreground">{a.summary}</p> : null}
        <div className="mt-6 space-y-4 text-base leading-relaxed text-foreground">
          {doc.blocks.map((b, i) =>
            b.kind === "ul" ? <ul key={i} className="list-disc space-y-1.5 pl-6">{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>
            : b.kind === "h2" ? <h2 key={i} className="pt-4 text-xl font-semibold text-ink">{b.text}</h2>
            : b.kind === "h3" ? <h3 key={i} className="pt-2 text-lg font-semibold text-ink">{b.text}</h3>
            : <p key={i}>{b.text}</p>,
          )}
        </div>
        <div className="mt-10 rounded-xl border border-border bg-muted/40 p-4 sm:p-5">
          <HelpSearchBox />
          <p className="mt-4 text-sm text-muted-foreground">Still need help? Email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary hover:underline">{SUPPORT_EMAIL}</a>.</p>
        </div>
      </article>
    </PublicLayout>
  );
}
