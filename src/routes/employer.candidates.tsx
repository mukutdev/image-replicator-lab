import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Lock, Sparkles, SlidersHorizontal, Users, X } from "lucide-react";
import { byTier, detailsLocked } from "@/lib/employer-contact";
import { ChoiceChip, EmptyState, PageHeader, toggleIn } from "@/components/jobsanytime";
import { PoolCandidateCard } from "@/components/jobsanytime/PoolCandidateCard";
import { CandidateProfileSheet } from "@/components/jobsanytime/CandidateProfileSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { pageHead } from "@/lib/seo";
import { candidatePool, currentEmployer, type PoolCandidate } from "@/mocks";

export const Route = createFileRoute("/employer/candidates")({
  head: () => pageHead("Search candidates", "Search the JobsAnytime resume database by skill, location and availability."),
  component: SearchPage,
});

const locations = Array.from(new Set(candidatePool.map((c) => c.location)));
const availabilityOpts = ["Immediately", "2 weeks", "1 month"];
const typeOpts = ["Full-time", "Part-time", "Contract", "Temporary"];

interface F { skills: string; locs: string[]; minExp: number; avail: string[]; types: string[] }
const empty: F = { skills: "", locs: [], minExp: 0, avail: [], types: [] };

function SearchPage() {
  const [f, setF] = useState<F>(empty);
  const [open, setOpen] = useState<PoolCandidate | null>(null);
  const locked = detailsLocked;
  const [query, setQuery] = useState("");
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const runSearch = (q: string) => { setQuery(q); setCriteria(parseQuery(q)); };

  const results = useMemo(() => {
    return candidatePool.filter((c) =>
      criteria.filter((k) => !k.soft).every((k) => k.test(c)) &&
      (!criteria.some((k) => k.soft) || criteria.some((k) => k.soft && k.test(c))) &&
      (!f.locs.length || f.locs.includes(c.location)) &&
      c.experience_years >= f.minExp &&
      (!f.avail.length || f.avail.includes(c.availability)) &&
      (!f.types.length || f.types.includes(c.job_type)),
    ).sort(byTier);
  }, [f, criteria]);

  const filters = <Filters f={f} setF={setF} />;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader title="Search candidates" description="Browse candidates who have chosen to be discovered by employers." />

      <div className="flex gap-2">
        <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); runSearch(query); }}>
          <span className="pointer-events-none absolute left-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
            <Sparkles className="size-3.5" />AI search
          </span>
          <Input className="h-12 pl-28 pr-24" placeholder="Describe who you need, e.g. warehouse worker who can drive a forklift and is available immediately" maxLength={200} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="AI search" />
          <Button type="submit" size="sm" className="absolute right-1.5 top-1/2 -translate-y-1/2">Search</Button>
        </form>
        <Drawer>
          <DrawerTrigger asChild>
            <Button variant="outline" className="h-11 lg:hidden"><SlidersHorizontal className="size-4" />Filters</Button>
          </DrawerTrigger>
          <DrawerContent className="max-h-[85vh]">
            <DrawerTitle className="px-4 pt-4">Filters</DrawerTitle>
            <div className="overflow-y-auto p-4">{filters}</div>
          </DrawerContent>
        </Drawer>
      </div>

      <div className="-mt-3 flex flex-wrap gap-2">
        {examples.map((q) => (
          <button key={q} type="button" onClick={() => runSearch(q)} className="rounded-full border border-border bg-surface px-3 py-1 text-xs text-foreground hover:border-primary hover:text-primary">{q}</button>
        ))}
      </div>

      {criteria.length ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Showing candidates who match:</span>
          {criteria.map((k) => (
            <span key={k.label} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {k.label}
              <button type="button" aria-label={`Remove ${k.label}`} onClick={() => setCriteria((cs) => cs.filter((x) => x.label !== k.label))}><X className="size-3" /></button>
            </span>
          ))}
        </div>
      ) : null}

      {locked ? (
        <div className="flex flex-col gap-3 rounded-xl border border-featured/40 bg-featured/10 p-4 sm:flex-row sm:items-center">
          <Lock className="size-5 shrink-0 text-ink" />
          <p className="flex-1 text-sm text-ink">Job packs don't include candidate search or contacting. Contact details are hidden. Start a monthly plan to contact candidates directly.</p>
          <Button asChild size="sm"><Link to="/employer/billing">See monthly plans</Link></Button>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="hidden h-fit rounded-xl border border-border bg-surface p-4 lg:block">{filters}</aside>
        <div className="min-w-0 space-y-3">
          <p className="nums text-sm text-muted-foreground"><span className="font-semibold text-ink">{results.length}</span> candidates found</p>
          {results.length ? (
            results.map((c) => <PoolCandidateCard key={c.id} c={c} onOpen={() => setOpen(c)} locked={locked} />)
          ) : (
            <EmptyState icon={Users} title="No candidates match" description="Try fewer filters or a broader skill." action={<Button variant="outline" onClick={() => setF(empty)}>Clear filters</Button>} />
          )}
        </div>
      </div>

      <CandidateProfileSheet c={open} onClose={() => setOpen(null)} locked={locked} />
    </div>
  );
}

interface Criterion { label: string; test: (c: PoolCandidate) => boolean; soft?: boolean }

const examples = [
  "Warehouse worker who can drive a forklift, available immediately",
  "Experienced furniture salesperson in Lakewood",
  "Part-time office admin who knows QuickBooks",
];

const has = (c: PoolCandidate, w: string) =>
  [c.current_title, ...c.skills, ...c.reasons, c.summary].some((t) => t.toLowerCase().includes(w));

const stop = new Set("a an the and or who with can is are in for to of experienced experience someone need needs worker person people looking available immediately part full time".split(" "));

/** Static stand-in for AI query understanding. */
function parseQuery(q: string): Criterion[] {
  const t = q.toLowerCase();
  const out: Criterion[] = [];
  if (t.includes("immediately") || t.includes("available now")) out.push({ label: "available immediately", test: (c) => c.availability === "Immediately" });
  if (t.includes("part-time") || t.includes("part time")) out.push({ label: "part-time", test: (c) => c.job_type === "Part-time" });
  for (const l of locations) {
    const city = l.split(",")[0]!.toLowerCase();
    if (t.includes(city)) out.push({ label: city[0]!.toUpperCase() + city.slice(1), test: (c) => c.location === l });
  }
  const words = t.replace(/[^a-z\s-]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !stop.has(w) && !out.some((o) => o.label.toLowerCase() === w));
  for (const w of words) {
    const stem = w.replace(/(ing|er|s)$/, "");
    if (stem.length > 3 && candidatePool.some((c) => has(c, stem))) out.push({ label: w === "drive" ? "can drive" : `${w} experience`, test: (c) => has(c, stem), soft: true });
  }
  return out;
}

function Filters({ f, setF }: { f: F; setF: (f: F) => void }) {
  return (
    <div className="space-y-5">
      <Group title="Location">{locations.map((l) => <ChoiceChip key={l} label={l.replace(", NJ", "")} selected={f.locs.includes(l)} onToggle={() => setF({ ...f, locs: toggleIn(f.locs, l) })} />)}</Group>
      <div>
        <p className="mb-2 text-sm font-semibold text-ink">Experience: <span className="nums">{f.minExp}+</span> yrs</p>
        <Slider value={[f.minExp]} min={0} max={10} step={1} onValueChange={(v) => setF({ ...f, minExp: v[0] ?? 0 })} aria-label="Minimum experience" />
      </div>
      <Group title="Availability">{availabilityOpts.map((a) => <ChoiceChip key={a} label={a} selected={f.avail.includes(a)} onToggle={() => setF({ ...f, avail: toggleIn(f.avail, a) })} />)}</Group>
      <Group title="Job type">{typeOpts.map((t) => <ChoiceChip key={t} label={t} selected={f.types.includes(t)} onToggle={() => setF({ ...f, types: toggleIn(f.types, t) })} />)}</Group>
      <Button variant="ghost" size="sm" onClick={() => setF(empty)}>Reset filters</Button>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-ink">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
