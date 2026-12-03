import { CategoryPicker } from "@/components/jobsanytime/CategoryPicker";
import { PageContainer } from "@/components/app";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { EmptyState, PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { pageHead } from "@/lib/seo";
import { activeCategories, categoryBySlug, useCategories } from "@/config/categories";
import { markets } from "@/mocks/markets";
import { useSessionInfo } from "@/lib/auth";
import { AlertMoreFilters } from "@/components/jobsanytime/AlertMoreFilters";
import { createJobAlert, emptyAlertFilters, type AlertFilters, myJobAlerts, updateMyJobAlert, type AlertFrequency, type JobAlertRow } from "@/lib/db/alerts";
import { friendlyError } from "@/lib/db/errors";
import { getMyCandidateProfile } from "@/lib/db/profiles";

/** C19: an alert prefilled from the candidate profile (first preferred field + profile area). */
type AlertDefaults = { category: string; market: string };
function profileAlertDefaults(p: { preferred_categories?: string[] | null; market_slug?: string | null } | null | undefined): AlertDefaults | null {
  const category = (p?.preferred_categories ?? []).find((c) => !!categoryBySlug(c)) ?? "";
  const market = p?.market_slug && markets.some((m) => m.slug === p.market_slug) ? p.market_slug : "";
  return category || market ? { category, market } : null;
}

export const Route = createFileRoute("/candidate/alerts")({
  head: () => pageHead("Job alerts", "Choose which new jobs you hear about, and how."),
  component: AlertsPage,
});

const alertsQueryKey = ["my-job-alerts"] as const;

function AlertsPage() {
  useCategories();
  const session = useSessionInfo();
  const queryClient = useQueryClient();
  const alerts = useQuery({ queryKey: [...alertsQueryKey, session.data?.userId], queryFn: myJobAlerts });
  const [creating, setCreating] = useState(false);
  const [fromProfile, setFromProfile] = useState(false);
  const profile = useQuery({ queryKey: ["candidate", "alert-profile", session.data?.userId], queryFn: getMyCandidateProfile, enabled: !!session.data?.userId, staleTime: 60_000 });
  const defaults = profileAlertDefaults(profile.data as never);
  const openCreate = (useProfile: boolean) => { setFromProfile(useProfile); setCreating(true); };
  const [removing, setRemoving] = useState<JobAlertRow | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: alertsQueryKey });

  const frequency = useMutation({
    mutationFn: ({ id, freq }: { id: string; freq: AlertFrequency }) => updateMyJobAlert(id, { frequency: freq }),
    onSuccess: () => { toast.success("Alert frequency updated"); void refresh(); },
    onError: (err) => toast.error(friendlyError(err)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => updateMyJobAlert(id, { unsubscribe: true }),
    onSuccess: () => {
      toast.success("Alert deleted");
      setRemoving(null);
      refresh();
    },
    onError: (err) => toast.error(friendlyError(err)),
  });

  return (
    <PageContainer size="default">
      <PageHeader title="Job alerts" description="New matching jobs sent to your email." />

      <Button data-tour="alert-create" size="lg" className="min-h-12 w-full sm:w-auto" onClick={() => openCreate(false)}><Plus className="size-4" aria-hidden />Create an alert</Button>
      {defaults ? <Button variant="outline" size="lg" className="mt-2 min-h-12 w-full sm:ml-2 sm:mt-0 sm:w-auto" onClick={() => openCreate(true)}><Bell className="size-4" aria-hidden />Alert from my profile</Button> : null}

      {alerts.isLoading ? (
        <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl border border-border bg-surface" />)}</div>
      ) : alerts.isError ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(alerts.error)}</p>
      ) : alerts.data?.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {alerts.data.map((a) => (
            <li key={a.id} className="min-w-0 rounded-xl border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{a.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {a.status === "pending" ? "Waiting for email confirmation" : a.frequency === "instant" ? "Instant — as soon as a match is posted" : "Daily — one summary each morning"}
                    {a.last_sent_at ? ` · Last sent ${new Date(a.last_sent_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}
                  </p>
                </div>
                <DropdownMenu><DropdownMenuTrigger asChild><Button data-tour="alert-actions" variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`More actions for ${a.label}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem className="text-destructive" onSelect={() => setRemoving(a)}><Trash2 className="size-4" aria-hidden />Delete alert</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
              </div>
              <div data-tour="alert-frequency" className="mt-3 flex items-center gap-2 border-t border-border pt-3 text-sm">
                <span className="text-muted-foreground">Send me</span>
                <div role="radiogroup" aria-label={`How often to send ${a.label}`} className="inline-flex rounded-lg border border-border bg-muted p-0.5">
                  {(["instant", "daily"] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={a.frequency === v} disabled={frequency.isPending} onClick={() => { if (a.frequency !== v) frequency.mutate({ id: a.id, freq: v }); }} className={`min-h-11 rounded-md px-4 text-sm font-medium transition-colors ${a.frequency === v ? "bg-surface text-ink shadow-sm" : "text-muted-foreground hover:text-ink"}`}>{v === "instant" ? "Instant" : "Daily"}</button>)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Bell} title="No alerts yet" description="Get new jobs by email the moment they're posted." action={<Button className="min-h-11" onClick={() => openCreate(!!defaults)}>{defaults ? "Create alert from my profile" : "Create alert"}</Button>} />
      )}

      <Dialog open={creating} onOpenChange={setCreating}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Create an alert</DialogTitle></DialogHeader><CreateAlertCard key={fromProfile ? "profile" : "blank"} defaults={fromProfile ? defaults : null} email={session.data?.email ?? ""} onCreated={() => { void refresh(); setCreating(false); }} /></DialogContent></Dialog>

      <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this alert?</AlertDialogTitle>
            <AlertDialogDescription>You'll stop getting "{removing?.label}" by email. You can create it again anytime.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep alert</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => removing && remove.mutate(removing.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete alert
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}

function CreateAlertCard({ email, onCreated, defaults }: { email: string; onCreated: () => void; defaults?: AlertDefaults | null }) {
  useCategories();
  const [category, setCategory] = useState(defaults?.category ?? "");
  const [sub, setSub] = useState("");
  const [market, setMarket] = useState(defaults?.market ?? "");
  const [freq, setFreq] = useState<AlertFrequency>("daily");
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState<AlertFilters>(emptyAlertFilters);

  const subs = category ? (categoryBySlug(category)?.subcategories ?? []) : [];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email) {
      toast.error("Your account email is missing. Please sign in again.");
      return;
    }
    setBusy(true);
    try {
      const res = await createJobAlert(email, freq, {
        categorySlug: category || undefined,
        subcategorySlug: sub || undefined,
        marketSlug: market || undefined,
      }, filters);
      if (res.already) toast.info("You already have this alert.", res.label ? { description: res.label } : undefined);
      else toast.success("Alert created ✓", res.label ? { description: res.label } : undefined);
      setFilters(emptyAlertFilters());
      setCategory("");
      setSub("");
      setMarket("");
      onCreated();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="min-w-0 space-y-3">
      {defaults ? <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">Filled in from your profile. Add a job type or minimum pay below if you want only those jobs.</p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2"><p className="text-xs font-medium text-muted-foreground">Category</p><CategoryPicker value={category ? { category, sub } : undefined} onChange={v => { setCategory(v.category); setSub(v.sub ?? ""); }} />{category ? <Button variant="link" className="min-h-11" onClick={() => { setCategory(""); setSub(""); }}>Use all categories</Button> : null}</div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">Location</Label>
          <Select value={market || "any"} onValueChange={(v) => setMarket(v === "any" ? "" : v)}>
            <SelectTrigger aria-label="Alert location" className="w-full">
              <SelectValue placeholder="Anywhere" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Anywhere</SelectItem>
              {markets.map((m) => <SelectItem key={m.slug} value={m.slug}>{m.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">Frequency</Label>
          <Select value={freq} onValueChange={(v) => setFreq(v as AlertFrequency)}>
            <SelectTrigger aria-label="Alert frequency" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily — one summary each morning</SelectItem>
              <SelectItem value="instant">Instant — as soon as a match is posted</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <AlertMoreFilters value={filters} onChange={setFilters} />
      <div className="mt-4 flex justify-end">
        <Button type="submit" disabled={busy} className="min-h-11">
          {busy ? "Creating…" : "Create alert"}
        </Button>
      </div>
    </form>
  );
}
