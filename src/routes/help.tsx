import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { ChevronDown } from "lucide-react";
import { SUPPORT_EMAIL } from "@/config/settings";
import { useSessionInfo } from "@/lib/auth";
import { visibleFaqs } from "@/lib/help-faqs";
import { pageHead } from "@/lib/seo";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";
export const Route = createFileRoute("/help")({ loader: ({ context }) => context.queryClient.ensureQueryData(seoPageQuery("help")), head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["help"] ?? { title: "Help", description: "JobsAnytime help." }, "/help"), errorComponent: PublicRouteError, notFoundComponent: PublicRouteNotFound, component: HelpPage });
function HelpPage() {
  const { data: session } = useSessionInfo();
  return <PublicLayout><div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6"><h1 className="text-3xl font-bold text-ink">Help</h1>{visibleFaqs(session?.roles).map(group => <section key={group.role}><h2 className="mb-3 text-xl font-semibold text-ink">{group.role}</h2><div className="divide-y divide-border border-y border-border">{group.items.map(([question, answer]) => <details key={question} className="group"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-medium text-ink hover:underline [&::-webkit-details-marker]:hidden">{question}<ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden /></summary><p className="pb-4 text-sm leading-relaxed text-muted-foreground">{answer}</p></details>)}</div></section>)}<section className="border-t border-border pt-6"><h2 className="font-semibold text-ink">Contact support</h2><a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 inline-block break-all text-primary hover:underline">{SUPPORT_EMAIL}</a></section></div></PublicLayout>;
}