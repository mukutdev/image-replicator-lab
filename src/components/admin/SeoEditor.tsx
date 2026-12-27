import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ListState, useAdminAction } from "./LiveAdmin";
import { canonicalUrl } from "@/config/site";
import { saveSeoPage, seoInputError, seoPageQuery, type SeoDefaults } from "@/lib/seo-pages";

export type SeoTarget = { key: string; label: string; path: string; defaults: SeoDefaults };
export function SeoEditor({ target }: { target: SeoTarget }) {
  const query = useQuery(seoPageQuery(target.key));
  const client = useQueryClient();
  const action = useAdminAction();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (query.data === undefined || dirty) return;
    setTitle(query.data?.title ?? ""); setDescription(query.data?.description ?? "");
  }, [query.data, dirty]);
  const issue = seoInputError(title, description);
  const save = (reset = false) => void action.run(async () => {
    await saveSeoPage(target.key, reset ? "" : title, reset ? "" : description);
    if (reset) { setTitle(""); setDescription(""); }
    setDirty(false);
    await client.invalidateQueries({ queryKey: ["public", "seo-page", target.key] });
  }, reset ? "Default SEO restored." : "SEO saved.").catch(() => {});
  return <section className="min-w-0 space-y-4 border-b border-border py-6 first:pt-0">
    <h2 className="font-semibold text-ink">{target.label}</h2>
    <ListState loading={query.isLoading} error={query.error} retry={query.refetch} />
    {query.data !== undefined && !query.isError && <>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="space-y-1.5"><Label htmlFor={`seo-title-${target.key}`}>Title</Label><Input id={`seo-title-${target.key}`} value={title} placeholder={target.defaults.title} onChange={e => { setDirty(true); setTitle(e.target.value); }} /><p className={`text-xs ${title.trim().length > 70 ? "text-destructive" : "text-muted-foreground"}`}>{title.trim() ? `${title.trim().length} characters` : `Using the default (${target.defaults.title.length} characters)`} · allowed 10–70</p></div>
          <div className="space-y-1.5"><Label htmlFor={`seo-description-${target.key}`}>Description</Label><Textarea id={`seo-description-${target.key}`} value={description} rows={3} placeholder={target.defaults.description} onChange={e => { setDirty(true); setDescription(e.target.value); }} /><p className={`text-xs ${description.trim().length > 160 ? "text-destructive" : "text-muted-foreground"}`}>{description.trim() ? `${description.trim().length} characters` : `Using the default (${target.defaults.description.length} characters)`} · allowed 50–160</p></div>
        </div>
        <div className="min-w-0 space-y-1 py-2" aria-label={`${target.label} search preview`}>
          <p className="break-all text-xs text-muted-foreground">{canonicalUrl(target.path)}</p>
          <p className="break-words text-xl text-search-preview">{title.trim() || target.defaults.title}</p>
          <p className="break-words text-sm text-foreground">{description.trim() || target.defaults.description}</p>
        </div>
      </div>
      {dirty && issue && <p role="alert" className="text-sm text-destructive">{issue}</p>}
      <div className="flex flex-wrap gap-2"><Button disabled={!!issue || !dirty || action.pending} loading={action.pending} onClick={() => save()}>Save</Button><Button variant="outline" disabled={action.pending} onClick={() => save(true)}>Use default</Button></div>
    </>}
  </section>;
}