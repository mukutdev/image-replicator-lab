import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Lock, Search, SlidersHorizontal, Users } from "lucide-react";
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
  const locked = currentEmployer.plan === "Basic";

  const results = useMemo(() => {
    const q = f.skills.trim().toLowerCase();
    return candidatePool.filter((c) =>
      (!q || c.skills.some((s) => s.toLowerCase().includes(q)) || c.current_title.toLowerCase().includes(q)) &&
      (!f.locs.length || f.locs.includes(c.location)) &&
      c.experience_years >= f.minExp &&
      (!f.avail.length || f.avail.includes(c.availability)) &&
      (!f.types.length || f.types.includes(c.job_type)),
    );
  }, [f]);

  const filters = <Filters f={f} setF={setF} />;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader title="Search candidates" description="Browse every candidate who has opted in to be found by employers." />

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-11 pl-9" placeholder="Skills or job title, e.g. forklift, QuickBooks" maxLength={80} value={f.skills} onChange={(e) => setF({ ...f, skills: e.target.value })} aria-label="Search skills" />
        </div>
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

      {locked ? (
        <div className="flex flex-col gap-3 rounded-xl border border-featured/40 bg-featured/10 p-4 sm:flex-row sm:items-center">
          <Lock className="size-5 shrink-0 text-ink" />
          <p className="flex-1 text-sm text-ink">You're on the <b>Basic</b> plan. Contact details are hidden. Upgrade to contact candidates directly.</p>
          <Button asChild size="sm"><Link to="/employer/billing">Upgrade to contact</Link></Button>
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
      <Button variant="ghost" size="sm" onClick={() => setF({ ...empty, skills: f.skills })}>Reset filters</Button>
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
