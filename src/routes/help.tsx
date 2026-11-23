import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { SUPPORT_EMAIL } from "@/config/settings";
import { useSessionInfo } from "@/lib/auth";
import { visibleFaqs } from "@/lib/help-faqs";
import { pageHead } from "@/lib/seo";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";
export const Route = createFileRoute("/help")({ loader: ({ context }) => context.queryClient.ensureQueryData(seoPageQuery("help")), head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["help"] ?? { title: "Help", description: "JobsAnytime help." }, "/help"), errorComponent: PublicRouteError, notFoundComponent: PublicRouteNotFound, component: HelpPage });
function HelpPage() {
  const { data: session } = useSessionInfo();
  return <PublicLayout><div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6"><h1 className="text-3xl font-bold text-ink">Help</h1>{visibleFaqs(session?.roles).map(group => <section key={group.role}><h2 className="mb-3 text-xl font-semibold text-ink">{group.role}</h2><Accordion type="multiple">{group.items.map(([question, answer]) => <AccordionItem key={question} value={question}><AccordionTrigger className="text-left">{question}</AccordionTrigger><AccordionContent className="text-sm leading-relaxed text-muted-foreground">{answer}</AccordionContent></AccordionItem>)}</Accordion></section>)}<section className="border-t border-border pt-6"><h2 className="font-semibold text-ink">Contact support</h2><a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 inline-block break-all text-primary hover:underline">{SUPPORT_EMAIL}</a></section></div></PublicLayout>;
}