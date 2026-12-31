import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, EyeOff, Plug } from "lucide-react";
import { SectionCard } from "@/components/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { TimeAgo } from "@/components/ui/time-ago";
import { cn } from "@/lib/utils";
import type { AtsLinkState, AtsSuggestion } from "@/lib/ats";
import { ATS_PROVIDERS, atsConnect, atsDisconnect, atsLinkJob, atsLinkStatesQuery, atsLinksQuery, atsLogQuery, atsName, atsSend, atsSetAuto, atsStatusQuery, atsSync, sendToast, type AtsProvider } from "@/lib/ats";

type TestResult = { ok?: boolean; error?: string; message?: string; account_label?: string };
const err = (e: unknown) => (e instanceof Error ? e.message : "That didn't go through. Try again.");

export function AtsSection({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const st = useQuery(atsStatusQuery(userId));
  const [replacing, setReplacing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["employer", "ats", userId] });

  const check = useMutation({ mutationFn: () => atsSync<TestResult>("test"), onSuccess: (r) => { setTest(r); refresh(); }, onError: (e) => setTest({ ok: false, error: err(e) }) });
  const disconnect = useMutation({ mutationFn: atsDisconnect, onSuccess: () => { toast.success("ATS disconnected"); setTest(null); refresh(); }, onError: (e) => toast.error(err(e)) });
  const auto = useMutation({ mutationFn: atsSetAuto, onSuccess: refresh, onError: (e) => toast.error(err(e)) });

  const s = st.data;
  return (
    <SectionCard tourTarget="ats-section" title="ATS">
      {st.isLoading ? <Skeleton className="h-32 w-full" /> : st.isError ? <p role="alert" className="text-sm text-destructive">{err(st.error)}</p> : !s?.connected || replacing ? (
        <ConnectForm replacing={replacing} defaultProvider={s?.provider} onCancel={replacing ? () => setReplacing(false) : undefined}
          onDone={(r) => { setTest(r); setReplacing(false); refresh(); }} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><Plug className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{atsName(s.provider)}</p>
              <p className="text-sm text-muted-foreground">Key ending in ••••{s.key_hint}</p>
            </div>
            <StatusBadge status={s.status} label={s.account_label} message={s.status_message} />
          </div>
          {test ? <TestLine r={test} /> : null}
          <div className="flex flex-wrap gap-2">
            <Button data-tour="ats-connect" variant="outline" size="sm" disabled={check.isPending} onClick={() => check.mutate()}>{check.isPending ? "Checking…" : "Check connection"}</Button>
            <Button variant="outline" size="sm" onClick={() => { setTest(null); setReplacing(true); }}>Replace key</Button>
            <Button variant="outline" size="sm" className="text-destructive" onClick={() => setConfirm(true)}>Disconnect</Button>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <Label htmlFor="ats-auto">Send new applicants automatically</Label>
            <Switch id="ats-auto" checked={s.auto_send ?? true} disabled={auto.isPending} onCheckedChange={(v) => auto.mutate(v)} />
          </div>
          <p className="nums text-sm text-foreground">Sent {s.counts?.sent ?? 0} · Waiting {s.counts?.waiting ?? 0} · Failed {s.counts?.failed ?? 0}</p>
          <p className="text-xs text-muted-foreground">Email and phone are included only when the job seeker shares their contact details. The resume is always attached when they have one.</p>
          {s.status === "ok" ? <JobLinks userId={userId} /> : null}
          <Activity userId={userId} provider={s.provider} />
        </div>
      )}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Disconnect {atsName(s?.provider)}?</AlertDialogTitle>
            <AlertDialogDescription>New applicants will stop going to your ATS. Your ATS keeps what was already sent.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => disconnect.mutate()}>Disconnect</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SectionCard>
  );
}

function StatusBadge({ status, label, message }: { status?: string | undefined; label?: string | null | undefined; message?: string | null | undefined }) {
  if (status === "ok") return <span className="rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success-fg">Connected{label ? ` · ${label}` : ""}</span>;
  if (status === "error") return <span className="max-w-full rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">Needs attention{message ? ` · ${message}` : ""}</span>;
  return <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">Not checked</span>;
}
function TestLine({ r }: { r: TestResult }) {
  return r.ok
    ? <p role="status" className="text-sm text-success-fg">Connection works{r.account_label ? ` · ${r.account_label}` : ""}.</p>
    : <p role="alert" className="text-sm text-destructive">{r.error ?? r.message ?? "The check didn't pass."}</p>;
}

function ConnectForm({ replacing, defaultProvider, onCancel, onDone }: { replacing: boolean; defaultProvider?: AtsProvider | undefined; onCancel?: (() => void) | undefined; onDone: (r: TestResult) => void }) {
  const [provider, setProvider] = useState<AtsProvider>(defaultProvider ?? "crelate");
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const connect = useMutation({
    mutationFn: async (k: string) => { await atsConnect(provider, k); return atsSync<TestResult>("test"); },
    onMutate: () => { setKey(""); setError(null); },
    onSuccess: onDone,
    onError: (e) => setError(err(e)),
  });
  const p = ATS_PROVIDERS.find((x) => x.id === provider)!;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (key.trim()) connect.mutate(key); }}>
      {!replacing ? <div><p className="font-semibold text-ink">Send applicants to your ATS</p>
        <p className="mt-1 text-sm text-muted-foreground">Connect Crelate or Recruiterflow and every new applicant is added there automatically, with their resume.</p></div> : null}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Your ATS">
        {ATS_PROVIDERS.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={provider === x.id} onClick={() => setProvider(x.id)}
            className={cn("rounded-lg border p-3 text-left font-semibold transition-colors", provider === x.id ? "border-primary bg-primary/5 text-ink" : "border-border text-foreground hover:border-primary/50")}>{x.name}</button>
        ))}
      </div>
      <div data-tour="ats-key" className="space-y-1.5">
        <Label htmlFor="ats-key">API key</Label>
        <div className="relative">
          <Input id="ats-key" name="ats-api-key" type={show ? "text" : "password"} autoComplete="off" data-1p-ignore data-lpignore="true" spellCheck={false} autoCapitalize="off" autoCorrect="off" className="pr-11" value={key} onChange={(e) => setKey(e.target.value)} />
          <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0" aria-label={show ? "Hide key" : "Show key"} aria-pressed={show} onClick={() => setShow((v) => !v)}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</Button>
        </div>
        <p className="text-xs text-muted-foreground">{p.help}</p>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex gap-2">
        <Button data-tour="ats-connect" type="submit" disabled={!key.trim() || connect.isPending}>{connect.isPending ? "Connecting…" : "Connect"}</Button>
        {onCancel ? <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button> : null}
      </div>
    </form>
  );
}

const NOT_LINKED = "__none";
function JobLinks({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const links = useQuery(atsLinksQuery(userId));
  const ext = useQuery({ queryKey: ["employer", "ats", userId, "ext-jobs"], queryFn: () => atsSync<{ ok?: boolean; error?: string; jobs?: { id: string; name: string; location?: string }[] }>("jobs"), staleTime: Infinity });
  const states = useQuery(atsLinkStatesQuery(userId));
  const link = useMutation({ mutationFn: ({ job, e }: { job: string; e: { id: string; name: string } | null }) => atsLinkJob(job, e),
    onSuccess: () => { toast.success("Saved"); void qc.invalidateQueries({ queryKey: ["employer", "ats", userId] }); }, onError: (e) => toast.error(err(e)) });
  const options = ext.data?.ok ? ext.data.jobs ?? [] : [];
  const stateOf = new Map((states.data ?? []).map((x) => [x.job_id, x]));
  return (
    <div className="space-y-2 border-t border-border pt-4">
      <p className="font-semibold text-ink">Link jobs</p>
      <p className="text-xs text-muted-foreground">Linked jobs put the applicant straight into that job's pipeline. Without a link they're added as a candidate only.</p>
      {states.data?.length ? <p className="text-xs text-muted-foreground">Jobs are linked automatically when the title matches an open job in your ATS. Close matches wait for you to confirm.</p> : null}
      {ext.data && !ext.data.ok ? <p role="alert" className="text-sm text-destructive">{ext.data.error ?? "Couldn't load your ATS jobs."}</p> : null}
      {links.isLoading ? <Skeleton className="h-20 w-full" /> : links.isError ? <p role="alert" className="text-sm text-destructive">{err(links.error)}</p> : !links.data?.length ? <p className="text-sm text-muted-foreground">No jobs yet.</p> : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {links.data.map((j) => (
            <li key={j.job_id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{j.title}{j.external_job_id && stateOf.get(j.job_id)?.link_source === "auto" ? <span className="ml-2 rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success-fg">Auto-linked</span> : null}</p>
                <p className="text-xs capitalize text-muted-foreground">{j.status.replace(/_/g, " ")}</p>
                <LinkNote s={stateOf.get(j.job_id)} busy={link.isPending} onConfirm={(o) => link.mutate({ job: j.job_id, e: o })} />
              </div>
              <Select value={j.external_job_id ?? NOT_LINKED} disabled={ext.isLoading || link.isPending}
                onValueChange={(v) => { const o = options.find((x) => x.id === v); link.mutate({ job: j.job_id, e: v === NOT_LINKED ? null : { id: v, name: o?.name ?? "" } }); }}>
                <SelectTrigger className="w-full sm:w-64" aria-label={`ATS job for ${j.title}`}><SelectValue placeholder={ext.isLoading ? "Loading…" : "Not linked"} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NOT_LINKED}>Not linked</SelectItem>
                  {j.external_job_id && !options.some((o) => o.id === j.external_job_id) ? <SelectItem value={j.external_job_id}>{j.external_job_name ?? j.external_job_id}</SelectItem> : null}
                  {options.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}{o.location ? ` · ${o.location}` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LinkNote({ s, busy, onConfirm }: { s: AtsLinkState | undefined; busy: boolean; onConfirm: (o: AtsSuggestion) => void }) {
  if (!s?.state) return null;
  if (s.state === "not_found") return <p className="mt-1 text-xs text-muted-foreground">No matching open job in your ATS. Choose one, or applicants are added as candidates only.</p>;
  if (s.state === "not_open") return <p className="mt-1 text-xs text-warning-fg">This job is closed in your ATS. Reopen it there or choose another job.</p>;
  const list = s.suggestions.slice(0, 3);
  return (
    <div className="mt-1.5 space-y-1">
      <p className={cn("text-xs", s.state === "linked_closed" ? "text-warning-fg" : "text-muted-foreground")}>
        {s.state === "linked_closed" ? "The linked ATS job is closed. New applicants wait until it's linked to an open job." : "Close match found. Confirm the right job:"}
      </p>
      {list.length ? <div className="flex flex-wrap gap-1.5">{list.map((o) => (
        <Button key={o.id} type="button" size="sm" variant="outline" className="h-auto max-w-full whitespace-normal py-1 text-left text-xs" disabled={busy} onClick={() => onConfirm(o)}>Link to {o.name}</Button>
      ))}</div> : null}
    </div>
  );
}

const FILTERS = [["All", null], ["Sent", "sent"], ["Waiting", "waiting"], ["Failed", "failed"]] as const;
function Activity({ userId, provider }: { userId: string; provider?: string | undefined }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<string | null>(null);
  const qc = useQueryClient();
  const log = useQuery({ ...atsLogQuery(userId, f), enabled: open });
  const again = useMutation({ mutationFn: (id: string) => atsSend([id]), onSuccess: (n) => { toast.success(sendToast(n, provider)); void qc.invalidateQueries({ queryKey: ["employer", "ats", userId] }); }, onError: (e) => toast.error(err(e)) });
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t border-border pt-4">
      <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="-ml-2">{open ? "Hide" : "Show"} recent activity</Button></CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-3">
        <div className="flex flex-wrap gap-1">{FILTERS.map(([l, v]) => <Button key={l} size="sm" variant={f === v ? "default" : "outline"} onClick={() => setF(v)}>{l}</Button>)}</div>
        {log.isLoading ? <Skeleton className="h-20 w-full" /> : log.isError ? <p role="alert" className="text-sm text-destructive">{err(log.error)}</p> : !log.data?.length ? <p className="text-sm text-muted-foreground">Nothing here yet.</p> : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {log.data.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium text-ink">{r.applicant_name} <span className="font-normal text-muted-foreground">· {r.job_title}</span></p>
                  <p className="text-xs text-muted-foreground"><span className="capitalize">{r.status}</span> · {r.source === "auto" ? "Automatic" : "Sent by you"} · {r.attempts} {r.attempts === 1 ? "try" : "tries"} · <TimeAgo iso={r.sent_at ?? r.created_at} /></p>
                  {r.warning ? <p className="mt-1 text-xs text-warning-fg">{r.warning}</p> : null}
                  {r.status === "failed" && r.last_error ? <p className="mt-1 text-xs text-destructive">{r.last_error}</p> : null}
                  {r.status === "held" ? <p className="mt-1 text-xs text-warning-fg">{r.last_error ?? "Waiting: the linked ATS job is closed. Sent automatically once the job is linked to an open one."}</p> : null}
                </div>
                {r.status === "failed" ? <Button size="sm" variant="outline" disabled={again.isPending} onClick={() => again.mutate(r.application_id)}>Send again</Button> : null}
              </li>
            ))}
          </ul>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
