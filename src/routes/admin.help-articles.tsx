import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { fmtDate } from "@/components/admin/AdminKit";
import { ListState } from "@/components/admin/LiveAdmin";
import { HELP_AUDIENCES, helpArticlesQuery, parseKeywords, saveHelpArticle, slugify, type HelpArticle, type HelpArticleInput, type HelpAudience } from "@/lib/help-articles";
import { pageHead } from "@/lib/seo";

/** E45 knowledge base editor: add, edit and hide help articles. Articles show on /help and in the chat assistant. */
export const Route = createFileRoute("/admin/help-articles")({ head: () => pageHead("Admin · Help articles", "Edit the help articles."), component: Page });

const blank: HelpArticleInput = { id: null, slug: "", audience: "all", title: "", summary: "", body: "", keywords: [], published: true, sort_order: 500 };

function Page() {
  const query = useQuery(helpArticlesQuery());
  const [editing, setEditing] = useState<HelpArticleInput | null>(null);
  const audience = (a: string) => HELP_AUDIENCES.find((x) => x.id === a)?.label ?? a;
  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader title="Help articles" description="The knowledge base. Articles show on the Help page, pop up while people type a question, and the chat assistant answers from them."
        actions={<Button onClick={() => setEditing({ ...blank })}><Plus className="size-4" aria-hidden />New article</Button>} />
      <ListState loading={query.isLoading} error={query.error} retry={query.refetch} />
      {query.data ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {query.data.map((a: HelpArticle) => (
            <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{a.title} {a.published ? null : <Badge variant="secondary" className="ml-1">Hidden</Badge>}</p>
                <p className="mt-1 text-sm text-muted-foreground">{a.summary}</p>
                <p className="mt-1 text-xs text-muted-foreground">{audience(a.audience)} · /help/{a.slug} · updated {fmtDate(a.updated_at)}</p>
              </div>
              <div className="flex gap-2">
                {a.published ? <Button asChild variant="ghost" size="sm"><Link to="/help/$slug" params={{ slug: a.slug }} target="_blank">View</Link></Button> : null}
                <Button variant="outline" size="sm" onClick={() => setEditing({ id: a.id, slug: a.slug, audience: a.audience, title: a.title, summary: a.summary, body: a.body, keywords: a.keywords, published: a.published, sort_order: a.sort_order })}>Edit</Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-sm text-muted-foreground">Writing tips: one question per article, short sentences. In the text, a blank line starts a new paragraph, a line starting with "- " is a bullet, and "## " starts a small heading. Don't put prices in articles; prices are shown on the posting page.</p>
      {editing ? <EditDialog value={editing} onClose={() => setEditing(null)} /> : null}
    </PageContainer>
  );
}

function EditDialog({ value, onClose }: { value: HelpArticleInput; onClose: () => void }) {
  const qc = useQueryClient();
  const [a, setA] = useState(value);
  const [kw, setKw] = useState(value.keywords.join(", "));
  const [slugTouched, setSlugTouched] = useState(!!value.id);
  const set = (p: Partial<HelpArticleInput>) => setA((x) => ({ ...x, ...p }));
  const save = useMutation({
    mutationFn: () => saveHelpArticle({ ...a, keywords: parseKeywords(kw) }),
    onSuccess: () => { toast.success("Article saved"); void qc.invalidateQueries({ queryKey: ["help-articles"] }); onClose(); },
    onError: (e) => toast.error((e as Error).message),
  });
  const ok = a.title.trim().length >= 3 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug) && a.body.trim().length > 0;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{a.id ? "Edit article" : "New article"}</DialogTitle>
          <DialogDescription>Changes show on the site within a few minutes.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="ha-title">Question or title</Label>
            <Input id="ha-title" value={a.title} maxLength={140} onChange={(e) => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })} placeholder="How do I apply for a job?" /></div>
          <div className="space-y-1.5"><Label htmlFor="ha-summary">One-line answer</Label>
            <Input id="ha-summary" value={a.summary} maxLength={300} onChange={(e) => set({ summary: e.target.value })} placeholder="Shown under the title in search results." /></div>
          <div className="space-y-1.5"><Label htmlFor="ha-body">Full answer</Label>
            <Textarea id="ha-body" rows={10} value={a.body} maxLength={20000} onChange={(e) => set({ body: e.target.value })} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Who it's for</Label>
              <Select value={a.audience} onValueChange={(v) => set({ audience: v as HelpAudience })}>
                <SelectTrigger aria-label="Who it's for"><SelectValue /></SelectTrigger>
                <SelectContent>{HELP_AUDIENCES.map((x) => <SelectItem key={x.id} value={x.id}>{x.label}</SelectItem>)}</SelectContent>
              </Select></div>
            <div className="space-y-1.5"><Label htmlFor="ha-slug">Web address</Label>
              <Input id="ha-slug" value={a.slug} maxLength={80} onChange={(e) => { setSlugTouched(true); set({ slug: slugify(e.target.value) }); }} />
              <p className="text-xs text-muted-foreground">jobsanytime.net/help/{a.slug || "…"}</p></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="ha-kw">Search words (comma separated)</Label>
            <Input id="ha-kw" value={kw} onChange={(e) => setKw(e.target.value)} placeholder="apply, application, send resume" />
            <p className="text-xs text-muted-foreground">Other words people might type for this question.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="ha-sort">Order on the Help page</Label>
              <Input id="ha-sort" type="number" value={a.sort_order} onChange={(e) => set({ sort_order: Number(e.target.value) || 0 })} /></div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"><Label htmlFor="ha-pub">Show on the site</Label>
              <Switch id="ha-pub" checked={a.published} onCheckedChange={(v) => set({ published: v })} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!ok} loading={save.isPending} loadingText="Saving…" onClick={() => save.mutate()}>Save article</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
