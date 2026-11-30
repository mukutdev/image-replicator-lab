import { CandidateAvatars } from "@/components/jobsanytime/CandidateAvatar";
import { ContactAllowanceBanner } from "@/components/employer/ContactAllowanceBanner";
import { canContactPerson, contactAllowanceQuery, contactedCandidatesQuery } from "@/lib/package-access";
import { useEffect, useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Search, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { MatchCandidateCard } from "@/components/jobsanytime/MatchCandidateCard";
import { InviteDialog } from "@/components/employer/InviteDialog";
import { MessageCandidateDialog } from "@/components/employer/MessageCandidateDialog";
import { CandidateDetailSheet } from "@/components/employer/CandidateDetailSheet";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AI_SEARCH_MIN_CHARS, candidateCardExtrasQuery, candidateFindQuery, extrasByCandidate, SEARCH_PAGE_SIZE, type MatchedCandidate } from "@/lib/matching";
import { employerDashboardQuery } from "@/lib/db/dashboards";
import { markets } from "@/mocks/markets";
import { categories, useCategories } from "@/config/categories";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/candidates")({
  head: () => pageHead("Search candidates", "Search candidate profiles by skills, field and location."),
  component: EmployerCandidates,
});

const EXPERIENCE_OPTIONS = [
  { value: "any", label: "Any experience", years: undefined },
  { value: "1", label: "1+ years", years: 1 },
  { value: "3", label: "3+ years", years: 3 },
  { value: "5", label: "5+ years", years: 5 },
  { value: "10", label: "10+ years", years: 10 },
] as const;

function EmployerCandidates() {
  const { session } = Route.useRouteContext();
  const { company } = Route.useRouteContext();
  return <CandidateSearch userId={session.userId} companyId={company.id} />;
}

function CandidateSearch({ userId, companyId }: { userId: string; companyId: string }) {
  useCategories();
  const { data: dashboard } = useSuspenseQuery(employerDashboardQuery(userId));
  const liveJobs = dashboard.jobs.filter((j) => j.status === "active").map((j) => ({ id: j.id, title: j.title }));

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [market, setMarket] = useState("");
  const [category, setCategory] = useState("");
  const [years, setYears] = useState<string>("any");
  const [page, setPage] = useState(1);
  const [inviting, setInviting] = useState<MatchedCandidate | null>(null);
  const [messaging, setMessaging] = useState<MatchedCandidate | null>(null);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());
  const [viewingId, setViewingId] = useState<string | null>(null);
  const allowance = useQuery(contactAllowanceQuery(userId));
  const contacted = useQuery(contactedCandidatesQuery(userId, companyId));
  const canContact = (c: MatchedCandidate) => canContactPerson(allowance.data, c, invitedIds.has(c.candidate_id) || contacted.data?.has(c.candidate_id));
  const contactButton = (c: MatchedCandidate) => (
      <Button size="sm" variant="outline" disabled={!canContact(c)} onClick={() => setMessaging(c)}>Message</Button>
    );
  const hasLivePaidPost = dashboard.jobs.some((j) => j.status === "active" && j.post_type !== "free");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 600);
    return () => clearTimeout(t);
  }, [q]);

  const minYears = EXPERIENCE_OPTIONS.find((o) => o.value === years)?.years;
  const aiMode = debouncedQ.length >= AI_SEARCH_MIN_CHARS;
  const filters = {
    q: aiMode ? debouncedQ : undefined,
    marketSlug: market || undefined,
    categorySlug: category || undefined,
    minYears,
    offset: (page - 1) * SEARCH_PAGE_SIZE,
  };
  const search = useQuery({ ...candidateFindQuery(userId, filters), placeholderData: keepPreviousData });

  const rows = search.data?.rows ?? [];
  const extrasQ = useQuery(candidateCardExtrasQuery(userId, rows.map((r) => r.candidate_id)));
  const extras = extrasByCandidate(extrasQ.data);
  const total = search.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE));
  const resetPage = () => setPage(1);

  return (
    <CandidateAvatars ids={rows.map(c => c.candidate_id)}>
    <PageContainer size="wide" className="space-y-5">
      <PageHeader title="Search candidates" description="Search job seekers who chose to be found by employers." />
      <ContactAllowanceBanner userId={userId} />
      {contacted.error ? <p role="alert" className="text-sm text-destructive">{contacted.error.message}</p> : null}

      <div className="space-y-2 rounded-xl border border-border bg-surface p-3 shadow-card">
      <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,180px))]">
      <form className="min-w-0" onSubmit={(e) => { e.preventDefault(); setDebouncedQ(q.trim()); resetPage(); }} role="search">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(e) => { setQ(e.target.value); resetPage(); }}
            placeholder="Describe who you need, e.g. bookkeeper who knows QuickBooks"
            className="h-11 pl-9 text-base"
            data-tour="candidate-search" aria-label="Search candidates"
          />
        </div>
      </form>

        <Select value={market || "all"} onValueChange={(v) => { setMarket(v === "all" ? "" : v); resetPage(); }}>
          <SelectTrigger className="h-11" aria-label="Filter by location"><SelectValue placeholder="All locations" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All locations</SelectItem>
            {markets.map((m) => <SelectItem key={m.slug} value={m.slug}>{m.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={category || "all"} onValueChange={(v) => { setCategory(v === "all" ? "" : v); resetPage(); }}>
          <SelectTrigger className="h-11" aria-label="Filter by field"><SelectValue placeholder="All fields" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All fields</SelectItem>
            {categories.filter((c) => c.active).map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={years} onValueChange={(v) => { setYears(v); resetPage(); }}>
          <SelectTrigger className="h-11" aria-label="Filter by experience"><SelectValue placeholder="Any experience" /></SelectTrigger>
          <SelectContent>
            {EXPERIENCE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <p className="px-1 text-xs text-muted-foreground">Search in plain words — we look at work history and skills, not just keywords.</p>
      </div>

      {search.isLoading ? <TableSkeleton rows={4} /> : search.isError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {search.error instanceof Error ? search.error.message : "That didn't go through. Check your connection and try again."}
          <Button size="sm" variant="outline" className="ml-2" onClick={() => void search.refetch()}>Try again</Button>
        </div>
      ) : !rows.length ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
          <UsersRound className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <p className="mt-2 font-semibold text-ink">No job seekers match yet.</p>
          <p className="mt-1 text-sm text-muted-foreground">Try fewer filters.</p><Button variant="outline" className="mt-3" onClick={() => { setQ(""); setDebouncedQ(""); setMarket(""); setCategory(""); setYears("any"); resetPage(); }}>Clear filters</Button>
        </div>
      ) : (
        <>
          <p className="nums text-sm text-muted-foreground">{total} result{total === 1 ? "" : "s"}</p>
          <div className="grid gap-3 xl:grid-cols-2">
            {rows.map((c) => (
              <MatchCandidateCard
                key={c.candidate_id}
                candidate={c}
                maxReasons={3}
                extras={extras.get(c.candidate_id)}
                onView={() => setViewingId(c.candidate_id)}
                action={
                  c.applied ? (
                    <span className="rounded-full bg-match-strong px-2.5 py-0.5 text-xs font-semibold text-match-strong-foreground">Applied</span>
                  ) : c.invited || invitedIds.has(c.candidate_id) ? (
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">Invited ✓</span>
                  ) : (
                    <Button size="sm" disabled={!liveJobs.length || !canContact(c)} onClick={() => setInviting(c)}>Invite to apply</Button>
                  )
                }
                extraAction={contactButton(c)}
              />
            ))}
          </div>
          {!liveJobs.length ? <p className="text-sm text-muted-foreground">You need a live job to send invites. <Link to="/employer/jobs/new" className="font-medium text-primary hover:underline">Post a job</Link></p> : null}
          {pages > 1 ? (
            <div className="flex items-center justify-between text-sm">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="nums text-muted-foreground">Page {page} of {pages}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          ) : null}
        </>
      )}

      <InviteDialog
        candidate={inviting}
        jobs={liveJobs}
        open={!!inviting}
        onClose={() => setInviting(null)}
        onInvited={(candidateId) => setInvitedIds((prev) => new Set([...prev, candidateId]))}
      />
      <MessageCandidateDialog
        candidate={messaging}
        jobs={liveJobs}
        open={!!messaging}
        onClose={() => setMessaging(null)}
      />
      <CandidateDetailSheet
        userId={userId}
        candidates={rows}
        currentId={viewingId}
        onSelect={setViewingId}
        onClose={() => setViewingId(null)}
        extras={extras}
        showFindMore={!hasLivePaidPost}
        action={(c) =>
          c.applied ? (
            <span className="rounded-full bg-match-strong px-2.5 py-0.5 text-xs font-semibold text-match-strong-foreground">Applied</span>
          ) : c.invited || invitedIds.has(c.candidate_id) ? (
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">Invited ✓</span>
          ) : (
            <Button size="sm" variant="outline" disabled={!liveJobs.length || !canContact(c)} onClick={() => setInviting(c)}>Invite to apply</Button>
          )
        }
        extraAction={contactButton}
      />
    </PageContainer>
    </CandidateAvatars>
  );
}
