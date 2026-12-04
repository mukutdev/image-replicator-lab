import { createFileRoute } from "@tanstack/react-router";
import { EmployerPoints } from "@/components/home/EmployerPoints";
import { GUEST_POST_PATH, startHiring } from "@/lib/hiring-path";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";

export const Route = createFileRoute("/employers")({
  loader: ({ context }) => context.queryClient.ensureQueryData(seoPageQuery("employers")),
  head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["employers"] ?? { title: "For employers", description: "Hire across Jewish communities." }, "/employers"),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: EmployersPage,
});

const HOW_IT_WORKS = [
  ["Write your post", "Type a few notes, even messy ones. Our AI turns them into a full job post you can edit."],
  ["We review and share it", "Our team checks every post before it goes live. It stays up for 30 days."],
  ["Meet the right people", "Applications come in ranked Strong / Good / Potential, with the reason for each match."],
] as const;

function EmployersPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <PageHeader
          eyebrow="For employers"
          title="Hire across Jewish communities"
          description="Serving Jewish communities across America, and growing. Your team spends time on the right conversations."
          action={
            <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
              <a href={GUEST_POST_PATH} onClick={(e) => { e.preventDefault(); startHiring(); }}>Post your job free</a>
            </Button>
          }
        />

        {/* Walkthrough Dec 3: the page felt thin; TorahAnytime was buried; "AI prescreening" was unexplained. */}
        <EmployerPoints specialFirst className="mt-8 max-w-3xl rounded-2xl border border-border bg-surface p-5 sm:p-6" />

        <section aria-labelledby="how-it-works" className="mt-10">
          <h2 id="how-it-works" className="text-xl font-bold text-ink">How it works</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {HOW_IT_WORKS.map(([title, text], i) => (
              <li key={title} className="rounded-xl border border-border bg-surface p-5">
                <span className="nums flex size-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{i + 1}</span>
                <h3 className="mt-3 font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="prescreen-example" className="mt-10 max-w-3xl rounded-xl border border-border bg-surface p-5 sm:p-6">
          <h2 id="prescreen-example" className="text-xl font-bold text-ink">What is AI voice &amp; video prescreening?</h2>
          <p className="mt-2 text-sm text-muted-foreground">You pick a few questions. Each applicant answers them on their phone, by voice or short video, whenever it suits them. You get their answers with a short summary, so you only call the people worth calling.</p>
          <div className="mt-4 rounded-lg bg-muted p-4 text-sm">
            <p className="font-semibold text-ink">Example — Furniture sales, Lakewood</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-foreground">
              <li>"Tell us about a time you helped a customer choose a big purchase."</li>
              <li>"Can you work Sunday to Thursday, with an early finish on Friday?"</li>
            </ul>
            <p className="mt-2 text-muted-foreground">Summary you see: "3 years of retail sales, available Sun–Thu, clear and friendly on the phone."</p>
          </div>
        </section>

        <div className="mt-10 rounded-xl border border-border bg-surface p-6 text-center">
          <h2 className="text-xl font-bold text-ink">Ready to hire?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Create your job post in a few minutes.</p>
          <Button asChild size="lg" className="mt-4">
            <a href={GUEST_POST_PATH} onClick={(e) => { e.preventDefault(); startHiring(); }}>Post your job free</a>
          </Button>
        </div>
      </div>
    </PublicLayout>
  );
}
