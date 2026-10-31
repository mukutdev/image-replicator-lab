import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import DOMPurify from "dompurify";
import { Download, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, unwrap } from "@/lib/db/errors";

const SIGNED_SECONDS = 300;

/** Inline resume preview: PDF in an embedded viewer, DOCX rendered as sanitized HTML. */
export function ResumeViewer({ path, name }: { path: string | null; name: string }) {
  if (!path) {
    return (
      <div className="flex h-full min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background p-6 text-center">
        <FileText className="size-8 text-muted-foreground" aria-hidden />
        <p className="mt-2 text-sm font-medium text-ink">No resume uploaded</p>
        <p className="mt-1 text-xs text-muted-foreground">{name} hasn't added a resume to their profile yet.</p>
      </div>
    );
  }
  return <ResumeFile path={path} name={name} />;
}

function ResumeFile({ path, name }: { path: string; name: string }) {
  const q = useQuery({
    queryKey: ["employer", "resume-url", path],
    queryFn: async () => unwrap(await supabase.storage.from("resumes").createSignedUrl(path, SIGNED_SECONDS))!.signedUrl,
    staleTime: (SIGNED_SECONDS - 30) * 1000,
  });
  const url = q.data;
  const isDocx = /\.docx$/i.test(path);

  if (q.isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }
  if (q.isError || !url) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        {q.error ? friendlyError(q.error, "Couldn't load the resume. Please try again.") : "Couldn't load the resume. Please try again."}{" "}
        <Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant="outline">
          <a href={url} download><Download className="size-4" />Download</a>
        </Button>
        <Button asChild size="sm" variant="outline">
          <a href={url} target="_blank" rel="noreferrer"><ExternalLink className="size-4" />Open in new tab</a>
        </Button>
      </div>
      {isDocx ? <DocxPreview url={url} /> : (
        <iframe
          title={`Resume of ${name}`}
          src={url}
          className="h-[420px] w-full rounded-xl border border-border bg-background lg:h-full lg:min-h-[420px]"
        />
      )}
    </div>
  );
}

function DocxPreview({ url }: { url: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setHtml(null);
    setError(null);
    void (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const arrayBuffer = await res.arrayBuffer();
        const mammoth = await import("mammoth");
        const out = await mammoth.convertToHtml({ arrayBuffer });
        if (alive) setHtml(DOMPurify.sanitize(out.value));
      } catch {
        if (alive) setError("Couldn't preview this Word file. Download it instead.");
      }
    })();
    return () => { alive = false; };
  }, [url]);

  if (error) return <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</p>;
  if (html === null) return <Skeleton className="h-[420px] w-full" />;
  // eslint-disable-next-line react/no-danger -- sanitized with DOMPurify above
  return <div className="rich-text h-[420px] overflow-y-auto rounded-xl border border-border bg-background p-4 text-sm lg:h-full lg:min-h-[420px]" dangerouslySetInnerHTML={{ __html: html }} />;
}
