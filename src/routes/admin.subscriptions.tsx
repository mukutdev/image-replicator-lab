import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { PageHeader } from "@/components/jobsanytime";
import { DataList, fmtDate } from "@/components/admin/AdminKit";
import { FilterChip } from "@/components/app/FilterChip";
import { ListState, StatTiles, useAdminId } from "@/components/admin/LiveAdmin";
import { adminRpc } from "@/lib/admin-rpc";
import { supabase } from "@/integrations/supabase/client";
import { formatCents } from "@/lib/payments";
import { planStatusLabel } from "@/lib/plans";
import { pageHead } from "@/lib/seo";
import { getGivenPlans } from "@/lib/admin-given-plans";

export const Route = createFileRoute("/admin/subscriptions")({
  head: () => pageHead("Admin · Subscriptions", "Monthly plans, renewals and pack posts outstanding."),
  component: Page,
});

const rowSchema = z.object({
  company: z.string().nullable().default(null), plan: z.string(), status: z.string(), price_cents: z.number().default(0),
  current_period_end: z.string().nullable().default(null), cancel_at_period_end: z.boolean().default(false), test_mode: z.boolean().default(false),
  active_posts: z.number().default(0), max_active_posts: z.number().nullable().default(null), created_at: z.string(),
});
const schema = z.object({
  summary: z.object({ active: z.number().default(0), past_due: z.number().default(0), canceling: z.number().default(0), monthly_cents: z.number().default(0), pack_credits_out: z.number().default(0) }),
  rows: z.array(rowSchema).nullable().transform((v) => v ?? []),
});
type Tab = "live" | "ended" | "all";
const TABS: [Tab, string][] = [["live", "Live"], ["ended", "Ended"], ["all", "All"]];
const statusText = (r: z.infer<typeof rowSchema>) => ["canceled", "ended", "incomplete_expired"].includes(r.status) ? "Ended" : planStatusLabel(r);

function Page() {
  const id = useAdminId();
  const [tab, setTab] = useState<Tab>("live");
  const q = useQuery({ queryKey: ["admin", "subscriptions", id, tab], enabled: !!id, queryFn: async () => schema.parse(await adminRpc("admin_subscriptions", { _status: tab })) });
  const s = q.data?.summary;
  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader title="Subscriptions" description="Monthly plans and pack posts." />
      {s ? <StatTiles values={{ Active: s.active, "Payment problem": s.past_due, Canceling: s.canceling, "Monthly revenue": formatCents(s.monthly_cents), "Pack posts unused": s.pack_credits_out }} /> : null}
      <div role="tablist" aria-label="Subscription status" className="flex gap-2">
        {TABS.map(([k, label]) => <FilterChip key={k} role="tab" selected={tab === k} onClick={() => setTab(k)}>{label}</FilterChip>)}
      </div>
      <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
      {q.data ? <div data-tour="admin-subs-list"><DataList rows={q.data.rows} rowKey={(r) => `${r.company}-${r.plan}-${r.created_at}`} empty="No subscriptions to show." cols={[
        { label: "Company", render: (r) => <span className="font-medium text-ink">{r.company ?? "—"}</span> },
        { label: "Plan", render: (r) => <span>{r.plan}{r.test_mode ? <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">Test</span> : null}</span> },
        { label: "Status", render: (r) => <span data-tour="admin-subs-status" className="rounded bg-muted px-2 py-1 text-xs">{statusText(r)}</span> },
        { label: "Price", render: (r) => <span className="tabular-nums">{formatCents(r.price_cents)}/mo</span> },
        { label: "Posts", render: (r) => <span className="tabular-nums">{r.max_active_posts == null ? `${r.active_posts} · Unlimited` : `${r.active_posts} of ${r.max_active_posts}`}</span> },
        { label: "Period ends", render: (r) => fmtDate(r.current_period_end) },
        { label: "Started", render: (r) => fmtDate(r.created_at) },
      ]} /></div> : null}
      <GivenPlans />
      <ConciergePosts />
      <WhatsAppBroadcasts />
      <WhatsAppPlanPosts />
    </PageContainer>
  );
}

// New RPC (not in the generated types yet); kept bound to the client.
const rpcUntyped = supabase.rpc.bind(supabase) as unknown as (n: string) => Promise<{ data: unknown; error: { message: string } | null }>;
const waRow = z.object({ sent_at: z.string(), company: z.string(), job_title: z.string(), job_slug: z.string(), delivered: z.boolean().nullable().default(null) });

/** Dec 14: plan jobs sent to the WhatsApp groups (Agency 2/day, Premium 3/day; Sunday–Friday ~11:17 AM New York). */
function WhatsAppPlanPosts() {
  const id = useAdminId();
  const q = useQuery({ queryKey: ["admin", "whatsapp-plan-posts", id], enabled: !!id, queryFn: async () => { const { data, error } = await rpcUntyped("admin_whatsapp_plan_posts"); if (error) throw new Error(error.message); return z.array(waRow).parse(data ?? []); } });
  return (
    <section className="space-y-3 pt-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">WhatsApp posts from plans</h2>
        <p className="text-sm text-muted-foreground">Each weekday except Saturday, every employer on Agency (2 jobs) or Premium (3 jobs) gets its next live jobs sent as one message to all WhatsApp groups. Last 30 days.</p>
      </div>
      <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
      {q.data ? <DataList rows={q.data} rowKey={(r) => `${r.sent_at}-${r.job_slug}`} empty="Nothing sent yet." cols={[
        { label: "Sent", render: (r) => fmtDate(r.sent_at) },
        { label: "Company", render: (r) => <span className="font-medium text-ink">{r.company}</span> },
        { label: "Job", render: (r) => <a className="text-primary hover:underline" href={`/jobs/${r.job_slug}`} target="_blank" rel="noopener noreferrer">{r.job_title}</a> },
        { label: "Delivered", render: (r) => deliveredText(r.delivered, r.sent_at) },
      ]} /> : null}
    </section>
  );
}

/** Delivery answer is kept for a few hours only; after that an empty answer just means "not recorded". */
function deliveredText(d: boolean | null, sentAt: string | null) {
  if (d === true) return "Yes";
  if (d === false) return <span className="text-destructive">Failed</span>;
  // Aron #57: WhatsApp gives no delivery report for group posts; say so instead of a blank.
  if (!sentAt) return "—";
  return Date.now() - Date.parse(sentAt) < 3600_000 ? "Sending…" : <span className="text-muted-foreground">Sent · no delivery report</span>;
}

const bcRow = z.object({
  created_at: z.string(), due_at: z.string(), sent_at: z.string().nullable().default(null), skipped: z.string().nullable().default(null),
  round: z.number(), company: z.string(), job_title: z.string(), job_slug: z.string(), delivered: z.boolean().nullable().default(null),
});

/** Dec 14: paid website jobs sent to the WhatsApp groups (Blast/Advanced 1 round, Bombard 3 rounds; never on Shabbos). */
function WhatsAppBroadcasts() {
  const id = useAdminId();
  const q = useQuery({ queryKey: ["admin", "whatsapp-broadcasts", id], enabled: !!id, queryFn: async () => { const { data, error } = await rpcUntyped("admin_whatsapp_broadcasts"); if (error) throw new Error(error.message); return z.array(bcRow).parse(data ?? []); } });
  return (
    <section className="space-y-3 pt-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">WhatsApp posts of paid jobs</h2>
        <p className="text-sm text-muted-foreground">Blast and Advanced jobs (and free posts upgraded to them) go to all WhatsApp groups once when they go live; Bombard goes 3 times (then 2 and 4 days later). Sent Sunday–Thursday 8 AM–9 PM and Friday 8 AM–1 PM New York time. Last 30 days.</p>
      </div>
      <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
      {q.data ? <DataList rows={q.data} rowKey={(r) => `${r.job_slug}-${r.round}`} empty="Nothing yet." cols={[
        { label: "When", render: (r) => r.sent_at ? fmtDate(r.sent_at) : r.skipped ? "Skipped" : `Waiting · ${fmtDate(r.due_at)}` },
        { label: "Company", render: (r) => <span className="font-medium text-ink">{r.company}</span> },
        { label: "Job", render: (r) => <a className="text-primary hover:underline" href={`/jobs/${r.job_slug}`} target="_blank" rel="noopener noreferrer">{r.job_title}</a> },
        { label: "Round", render: (r) => <span className="tabular-nums">{r.round}</span> },
        { label: "Delivered", render: (r) => r.skipped ? r.skipped : r.sent_at ? deliveredText(r.delivered, r.sent_at) : "—" },
      ]} /> : null}
    </section>
  );
}

/** Dec 24: plans given by admin without a card (set per employer under Admin → Employers). */
function GivenPlans() {
  const id = useAdminId();
  const q = useQuery({ queryKey: ["admin", "given-plans", id, "all"], enabled: !!id, queryFn: () => getGivenPlans() });
  return (
    <section className="space-y-3 pt-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">Plans given by you</h2>
        <p className="text-sm text-muted-foreground">Employers who pay you directly. They work like paid plans and end on their own. Give or end one from the employer's details under Employers.</p>
      </div>
      <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
      {q.data ? <DataList rows={q.data} rowKey={(r) => r.id} empty="None yet." cols={[
        { label: "Company", render: (r) => <span className="font-medium text-ink">{r.company}</span> },
        { label: "Plan", render: (r) => r.plan },
        { label: "Status", render: (r) => <span className="rounded bg-muted px-2 py-1 text-xs">{r.ended_at ? "Ended" : r.live ? "Active" : Date.parse(r.starts_at) > Date.now() ? "Starts later" : "Ended"}</span> },
        { label: "Dates", render: (r) => `${fmtDate(r.starts_at)} – ${fmtDate(r.ended_at ?? r.ends_at)}` },
        { label: "Paid", render: (r) => r.paid_cents == null ? "—" : <span className="tabular-nums">{formatCents(r.paid_cents)}</span> },
        { label: "Note", render: (r) => r.note ?? "—" },
      ]} /> : null}
    </section>
  );
}

const cpRow = z.object({ created_at: z.string(), email: z.string(), company: z.string().nullable().default(null), job_title: z.string().nullable().default(null),
  job_slug: z.string().nullable().default(null), plan: z.string().nullable().default(null), months: z.number().nullable().default(null),
  paid_cents: z.number().nullable().default(null), new_company: z.boolean().default(false) });
const PLAN_NAME: Record<string, string> = { recruiter_pro: "Agency", recruiter_agency: "Premium", employer_monthly: "Employer Monthly", standard: "Blast", featured: "Advanced", free: "Free", plan: "Their plan" };

/** Dec 24: jobs Ariella posted for employers through the WhatsApp bot (message starting with POST). Last 90 days. */
function ConciergePosts() {
  const id = useAdminId();
  const q = useQuery({ queryKey: ["admin", "concierge-posts", id], enabled: !!id, queryFn: async () => { const { data, error } = await rpcUntyped("admin_concierge_posts"); if (error) throw new Error(error.message); return z.array(cpRow).parse(data ?? []); } });
  return (
    <section className="space-y-3 pt-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">Concierge posts</h2>
        <p className="text-sm text-muted-foreground">Jobs posted for employers through the WhatsApp bot. Send the bot a message starting with POST, then Email:, Plan: (e.g. Agency 1 month, Blast) and the job. Last 90 days.</p>
      </div>
      <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
      {q.data ? <DataList rows={q.data} rowKey={(r) => `${r.created_at}-${r.job_slug ?? r.email}`} empty="None yet." cols={[
        { label: "When", render: (r) => fmtDate(r.created_at) },
        { label: "Company", render: (r) => <span className="font-medium text-ink">{r.company ?? "—"}{r.new_company ? <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">New</span> : null}</span> },
        { label: "Email", render: (r) => r.email },
        { label: "Job", render: (r) => r.job_slug ? <a className="text-primary hover:underline" href={`/jobs/${r.job_slug}`} target="_blank" rel="noopener noreferrer">{r.job_title}</a> : (r.job_title ?? "Removed") },
        { label: "Plan", render: (r) => `${PLAN_NAME[r.plan ?? ""] ?? r.plan ?? "—"}${r.months ? ` · ${r.months} mo` : ""}` },
        { label: "Paid", render: (r) => r.paid_cents == null ? "—" : <span className="tabular-nums">{formatCents(r.paid_cents)}</span> },
      ]} /> : null}
    </section>
  );
}
