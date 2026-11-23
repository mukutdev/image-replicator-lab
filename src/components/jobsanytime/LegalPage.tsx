import { PublicLayout } from "@/components/layout/PublicLayout";
import { parseLegalDoc } from "@/lib/legal-doc";

/** Renders a legal text file (src/content/*.md): title, "Last updated" and plain text blocks. */
export function LegalPage({ source, fallbackTitle }: { source: string; fallbackTitle: string }) {
  const doc = parseLegalDoc(source);
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">{doc.title ?? fallbackTitle}</h1>
        {doc.updated ? <p className="mt-2 text-sm text-muted-foreground">Last updated: {doc.updated}</p> : null}
        <div className="mt-8 space-y-4 text-base leading-relaxed text-foreground">
          {doc.blocks.map((b, i) =>
            b.kind === "ul" ? <ul key={i} className="list-disc space-y-1.5 pl-6">{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>
            : b.kind === "h2" ? <h2 key={i} className="pt-4 text-xl font-semibold text-ink">{b.text}</h2>
            : b.kind === "h3" ? <h3 key={i} className="pt-2 text-lg font-semibold text-ink">{b.text}</h3>
            : <p key={i}>{b.text}</p>,
          )}
        </div>
      </article>
    </PublicLayout>
  );
}
