import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileText, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { helpSearchQuery } from "@/lib/help-articles";
import { cn } from "@/lib/utils";

/** Debounced text for search-as-you-type (300 ms). */
export function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** Matching help articles for what someone is typing (Help page search box and the chat assistant). */
export function HelpArticleHits({ text, limit = 3, onOpen, className, compact = false }: { text: string; limit?: number; onOpen?: () => void; className?: string; compact?: boolean }) {
  const q = useDebounced(text);
  const hits = useQuery({ ...helpSearchQuery(q, limit), enabled: q.trim().length >= 3 });
  if (q.trim().length < 3 || !hits.data?.length) return null;
  return (
    <div className={cn("space-y-1.5", className)} aria-live="polite">
      <p className="text-xs font-medium text-muted-foreground">{compact ? "Helpful articles" : "Articles that may help"}</p>
      <ul className="space-y-1.5">
        {hits.data.map((h) => (
          <li key={h.slug}>
            <Link to="/help/$slug" params={{ slug: h.slug }} onClick={onOpen}
              className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm hover:border-primary/40">
              <FileText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0"><span className="block font-medium text-ink">{h.title}</span>{compact ? null : <span className="block text-xs text-muted-foreground">{h.summary}</span>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Help page search box: articles appear while typing. Aron #29: Enter searches too, and there is always feedback
 *  (searching, nothing found with a way to reach a person). */
export function HelpSearchBox() {
  const [text, setText] = useState("");
  const q = useDebounced(text);
  const ready = q.trim().length >= 3;
  const hits = useQuery({ ...helpSearchQuery(q, 5), enabled: ready });
  return (
    <form role="search" className="space-y-3" onSubmit={(e) => e.preventDefault()}>
      <label htmlFor="help-search" className="text-sm font-semibold text-ink">What do you need help with?</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input id="help-search" type="search" enterKeyHint="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. upload my resume, post a job, delete my account" className="h-11 pl-9" autoComplete="off" />
      </div>
      {text.trim().length > 0 && text.trim().length < 3 ? <p className="text-xs text-muted-foreground">Keep typing…</p> : null}
      {ready && (hits.isLoading || q !== text) && !hits.data?.length ? <p className="text-xs text-muted-foreground" aria-live="polite">Searching…</p> : null}
      {ready && hits.isSuccess && !hits.data.length && q === text ? (
        <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm text-ink" aria-live="polite">
          No articles match “{q.trim()}”. Try other words, or browse the questions below. You can also email <a className="font-medium text-primary underline" href="mailto:support@jobsanytime.net">support@jobsanytime.net</a>.
        </p>
      ) : null}
      {ready && hits.isError ? <p className="text-sm text-destructive">Search isn't working right now. Please browse the questions below.</p> : null}
      <HelpArticleHits text={text} limit={5} />
    </form>
  );
}
