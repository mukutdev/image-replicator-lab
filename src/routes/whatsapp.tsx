import { createFileRoute, Link } from "@tanstack/react-router";
import { BellRing, CheckCircle2, MessageCircle, Users } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/jobsanytime/WhatsAppIcon";
import { WhatsAppGroupButton } from "@/components/jobsanytime/WhatsAppGroupButton";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";
import { displayWhatsAppNumber, whatsappChatLink } from "@/config/contact";
import { HERO_BADGES } from "@/lib/home-copy";
import { pageHead } from "@/lib/seo";

/** Public WhatsApp page (Aron C13): what the WhatsApp network is and one tap to chat. Number from src/config/contact.ts. */
export const Route = createFileRoute("/whatsapp")({
  head: () => pageHead("Jobs on WhatsApp — JobsAnytime", "Get new jobs on WhatsApp and chat with JobsAnytime. Join 30,000+ job seekers on our WhatsApp network."),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: WhatsAppPage,
});

function WhatsAppPage() {
  const link = whatsappChatLink();
  const points = [
    { icon: BellRing, text: "New jobs from employers in your community, sent to WhatsApp." },
    { icon: Users, text: `${HERO_BADGES.seekers.value} ${HERO_BADGES.seekers.label} already get them.` },
    { icon: MessageCircle, text: "Questions about a job or your account? Message us on WhatsApp." },
  ];
  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 md:py-16">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-wa-green/10"><WhatsAppIcon className="size-8 text-wa-green" /></span>
        <h1 className="mt-5 text-3xl font-bold text-ink sm:text-4xl">JobsAnytime on WhatsApp</h1>
        <p className="mt-3 text-lg text-muted-foreground">Get new jobs where you already chat, and reach us any time.</p>
        <ul className="mt-8 space-y-4">
          {points.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-3 text-ink"><Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />{text}</li>
          ))}
        </ul>
        <WhatsAppGroupButton className="mt-8 h-12 w-full sm:w-auto" />
        <div className="mt-8 rounded-2xl border border-border bg-surface p-6 shadow-card">
          <p className="text-sm text-muted-foreground">Our WhatsApp number</p>
          <p className="nums mt-1 text-2xl font-bold text-ink">{displayWhatsAppNumber()}</p>
          {link ? (
            <Button asChild size="lg" className="mt-5 h-12 w-full gap-2 rounded-xl bg-wa-green text-primary-foreground hover:bg-wa-green/90 sm:w-auto">
              <a href={link} target="_blank" rel="noopener noreferrer"><WhatsAppIcon className="size-5" />Chat with us on WhatsApp</a>
            </Button>
          ) : null}
          <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-match-strong-foreground" aria-hidden />We only send jobs to people who ask for them.</p>
        </div>
        <p className="mt-8 text-sm text-muted-foreground">Prefer email? <Link to="/candidate/alerts" className="font-semibold text-primary hover:underline">Set up email job alerts</Link>.</p>
      </div>
    </PublicLayout>
  );
}
