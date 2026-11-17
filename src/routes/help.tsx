import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { SUPPORT_EMAIL } from "@/config/settings";
import { pageHead } from "@/lib/seo";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";
export const Route = createFileRoute("/help")({ loader: ({ context }) => context.queryClient.ensureQueryData(seoPageQuery("help")), head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["help"] ?? { title: "Help", description: "JobsAnytime help." }, "/help"), errorComponent: PublicRouteError, notFoundComponent: PublicRouteNotFound, component: HelpPage });
const faqs = [
  { role: "Job seekers", items: [
    ["How do job matches work?", "Strong, Good and Potential matches are based on work history, skills, location and your chosen job fields. Upload your resume and keep your profile up to date."],
    ["Who can see my profile and contact details?", "Let employers find me allows employers to find your first name and last initial, headline, city, skills and work history. Your full name and resume are shared when you apply. Share my phone and email controls whether employers you apply to can see those contact details."],
    ["How do I follow an application?", "Open Applications to see Applied, Reviewed, Interview, Hired or Not a fit. Employers update these statuses; opening an application does not change its status."],
  ] },
  { role: "Employers", items: [
    ["How do I post a job and when will it appear?", "Complete your company profile, then choose Post new job. Submitted jobs are reviewed by our team, usually within a few hours. We email you when your post is live. One free post is allowed at a time, and its salary must be shown."],
    ["Where are payments and receipts?", "Standard and Featured posts use secure checkout. Follow the payment confirmation back to your account; your recorded receipts are available in Billing. If a paid post needs changes, edit and resubmit it without paying again."],
    ["Where do I find suggested candidates?", "Open Suggested candidates or select a live job in Applicants and choose the Suggested candidates tab. Find candidates searches job seekers who chose to be found. Searching and contacting job seekers is free for every signed-in employer."],
  ] },
  { role: "Admins", items: [
    ["Where do I review jobs and applications?", "Use Jobs for the review queue and Applications for application activity. Pricing, Markets and Categories are grouped under Settings."],
    ["Where do I review messaging safety?", "Messages lists flagged messages. Audit log shows recorded account activity. Unavailable reports are not shown in the menu."],
  ] },
  { role: "Messaging safety", items: [
    ["How do I stay safe in messages?", "Keep conversations on JobsAnytime. Do not send payment details, passwords or sensitive personal information. You can block a conversation; messages flagged by safety checks can be reviewed by an admin. Contact support if something feels wrong."],
  ] },
] as const;
function HelpPage() {
  return <PublicLayout><div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6"><h1 className="text-3xl font-bold text-ink">Help</h1>{faqs.map(group => <section key={group.role}><h2 className="mb-3 text-xl font-semibold text-ink">{group.role}</h2><Accordion type="multiple">{group.items.map(([question, answer]) => <AccordionItem key={question} value={question}><AccordionTrigger className="text-left">{question}</AccordionTrigger><AccordionContent className="text-sm leading-relaxed text-muted-foreground">{answer}</AccordionContent></AccordionItem>)}</Accordion></section>)}<section className="border-t border-border pt-6"><h2 className="font-semibold text-ink">Contact support</h2><a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 inline-block break-all text-primary hover:underline">{SUPPORT_EMAIL}</a></section></div></PublicLayout>;
}