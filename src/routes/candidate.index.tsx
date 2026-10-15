import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Bookmark,
  Check,
  Sparkles,
  CalendarCheck,
  MapPin,
  MessageCircle,
  Send,
  ShieldCheck,
} from "lucide-react";
import { CompanyLogo, MatchBadge, StatTile, StatusPill } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ApplicationStatus, MatchTier } from "@/mocks";

export const Route = createFileRoute("/candidate/")({
  head: () => ({
    meta: [
      { title: "Your dashboard — JobsAnytime" },
      { name: "description", content: "Your matched jobs, applications and alerts in one calm place." },
      { property: "og:title", content: "Your dashboard — JobsAnytime" },
      { property: "og:description", content: "Your personal job assistant across Jewish communities nationwide." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CandidateDashboard,
});

interface DashMatch {
  id: string;
  title: string;
  company: string;
  companyId: string;
  location: string;
  salary: string;
  tier: MatchTier;
  score: number;
  reasons: string[];
}

const dashMatches: DashMatch[] = [
  { id: "m1", title: "AI Specialist", company: "Northline Software", companyId: "co_06", location: "Brooklyn, NY", salary: "$65K–$75K", tier: "strong", score: 94, reasons: ["Retail experience", "Lakewood", "Salary fits"] },
  { id: "m2", title: "Showroom Salesperson", company: "Monsey Provisions", companyId: "co_03", location: "Lakewood, NJ", salary: "$60K–$70K", tier: "strong", score: 91, reasons: ["3 yrs sales", "5 miles away", "Salary fits"] },
  { id: "m3", title: "Operations Manager", company: "Havenbridge Capital", companyId: "co_04", location: "Monsey, NY", salary: "$70K–$85K", tier: "good", score: 82, reasons: ["Team lead experience", "Monsey", "Full-time"] },
  { id: "m4", title: "Office Administrator", company: "Bergen Care Group", companyId: "co_01", location: "Passaic, NJ", salary: "$50K–$58K", tier: "good", score: 78, reasons: ["Admin skills", "Passaic", "Hours fit"] },
  { id: "m5", title: "Purchasing Assistant", company: "Monsey Provisions", companyId: "co_03", location: "Monsey, NY", salary: "$55K–$65K", tier: "potential", score: 67, reasons: ["Vendor experience", "Monsey", "Salary close"] },
  { id: "m6", title: "Bookkeeper", company: "Williamsburg Works", companyId: "co_05", location: "Williamsburg, NY", salary: "$52K–$60K", tier: "potential", score: 63, reasons: ["Excel skills", "Williamsburg", "Part-time ok"] },
];

const tierOrder: { tier: MatchTier; label: string }[] = [
  { tier: "strong", label: "Strong" },
  { tier: "good", label: "Good" },
  { tier: "potential", label: "Potential" },
];

const recentApps: { id: string; title: string; company: string; companyId: string; date: string; status: ApplicationStatus; label: string }[] = [
  { id: "a1", title: "Sales Associate", company: "Monsey Provisions", companyId: "co_03", date: "Today", status: "submitted", label: "Sent" },
  { id: "a2", title: "Front Desk Coordinator", company: "Bergen Care Group", companyId: "co_01", date: "2 days ago", status: "reviewing", label: "Viewed" },
  { id: "a3", title: "Customer Success Rep", company: "Northline Software", companyId: "co_06", date: "4 days ago", status: "offer", label: "Shortlisted" },
  { id: "a4", title: "Retail Supervisor", company: "Williamsburg Works", companyId: "co_05", date: "1 week ago", status: "interview", label: "Interview" },
  { id: "a5", title: "Admin Assistant", company: "Havenbridge Capital", companyId: "co_04", date: "2 weeks ago", status: "rejected", label: "Not selected" },
];

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function CandidateDashboard() {
  const [greeting, setGreeting] = useState("Good morning");
  const [tab, setTab] = useState<MatchTier>("strong");
  const [saved, setSaved] = useState<Set<string>>(new Set(["m2"]));

  useEffect(() => {
    setGreeting(greetingFor(new Date().getHours()));
  }, []);

  const toggleSave = (id: string) =>
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-[32px] sm:leading-tight">{greeting}, Mukut</h1>
        <p className="mt-1 text-muted-foreground">
          We found 6 new jobs that fit you. Here's what's worth your time today.
        </p>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-ink">Stand out to employers: complete a short interview (about 10 min)</p>
          <p className="text-sm text-muted-foreground">Invited by Lakewood Home Furnishings · Showroom Salesperson</p>
        </div>
        <Button asChild size="sm"><Link to="/candidate/interview/$jobId" params={{ jobId: "ej_01" }}>Start interview</Link></Button>
      </div>


      {/* Your Matches */}
      <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary"><Sparkles className="size-3.5" aria-hidden />AI matching</p>
            <h2 className="mt-1 text-xl font-semibold text-ink sm:text-2xl">Your Matches</h2>
            <p className="text-sm text-muted-foreground">Jobs picked for you, and why they fit.</p>
          </div>
          <Link to="/candidate/matches" className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-primary hover:text-primary-hover">
            See all <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div role="tablist" className="mt-4 flex gap-1 overflow-x-auto border-b border-border">
          {tierOrder.map((t) => {
            const active = tab === t.tier;
            return (
              <button key={t.tier} role="tab" aria-selected={active} onClick={() => setTab(t.tier)}
                className={cn("-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium", active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-ink")}>
                {t.label}<span className="nums rounded-full bg-muted px-2 text-xs text-muted-foreground">{dashMatches.filter((m) => m.tier === t.tier).length}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {dashMatches.filter((m) => m.tier === tab).map((m) => (
                    <article key={m.id} className="flex min-w-0 flex-col rounded-xl border border-border bg-surface p-5 transition-shadow hover:shadow-md">
                      <div className="flex flex-wrap items-start gap-3">
                        <CompanyLogo id={m.companyId} size="md" />
                        <div className="min-w-[160px] flex-1">
                          <h3 className="truncate text-base font-semibold text-ink">{m.title}</h3>
                          <p className="truncate text-sm text-muted-foreground">{m.company}</p>
                        </div>
                        <MatchBadge tier={m.tier} reasons={m.reasons} className="shrink-0" />
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground">
                        <span className="inline-flex items-center gap-1"><MapPin className="size-4 text-muted-foreground" aria-hidden />{m.location}</span>
                        <span className="nums font-semibold text-ink">{m.salary}</span>
                      </div>
                      <ul className="mt-3 space-y-1.5">
                        {m.reasons.slice(0, 3).map((r) => (
                          <li key={r} className="flex items-center gap-2 text-sm text-foreground"><Check className="size-4 shrink-0 text-match-strong-foreground" aria-hidden />{r}</li>
                        ))}
                      </ul>
                      <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleSave(m.id)}
                          aria-pressed={saved.has(m.id)}
                          className={cn(saved.has(m.id) && "text-primary")}
                        >
                          <Bookmark className={cn("size-4", saved.has(m.id) && "fill-current")} aria-hidden />
                          {saved.has(m.id) ? "Saved" : "Save"}
                        </Button>
                        <Button size="sm" className="ml-auto">Apply</Button>
                      </div>
                    </article>
          ))}
        </div>
      </section>

      {/* Profile strength */}
      <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-sm font-semibold text-ink">Profile strength</p>
              <p className="nums text-sm font-semibold text-primary">70%</p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={70} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full w-[70%] rounded-full bg-primary" />
            </div>
            <p className="mt-3 text-sm text-foreground">
              <span className="font-medium text-ink">Next step:</span> Add your salary expectations to get better matches.
            </p>
          </div>
          <Button asChild variant="outline" className="shrink-0">
            <Link to="/candidate/profile">Add salary</Link>
          </Button>
        </div>
      </section>


      {/* Stats */}
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatTile label="Applications sent" value={12} icon={Send} />
        <StatTile label="Interviews" value={2} icon={CalendarCheck} />
        <StatTile label="Saved jobs" value={saved.size + 4} icon={Bookmark} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Recent applications */}
        <section className="min-w-0 rounded-xl border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold text-ink">Recent applications</h2>
            <Link to="/candidate/applications" className="text-sm font-semibold text-primary hover:text-primary-hover">View all</Link>
          </div>
          <ul className="divide-y divide-border">
            {recentApps.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                <CompanyLogo id={a.companyId} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{a.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{a.company} · {a.date}</p>
                </div>
                <StatusPill status={a.status} label={a.label} />
              </li>
            ))}
          </ul>
        </section>

        {/* WhatsApp */}
        <section className="h-fit rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-match-strong text-match-strong-foreground">
              <MessageCircle className="size-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">WhatsApp alerts: <span className="text-match-strong-foreground">On</span></p>
              <p className="nums text-sm text-muted-foreground">+1 (732) •••-••42</p>
            </div>
          </div>
          <p className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <ShieldCheck className="size-4" aria-hidden /> Number verified · Strong matches only
          </p>
          <Link to="/candidate/whatsapp" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover">
            Manage <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      </div>
    </div>
  );
}
