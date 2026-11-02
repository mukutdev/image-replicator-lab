import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { Download, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { friendlyError } from "@/lib/db/errors";
import { resumeSignedUrl } from "@/lib/db/storage";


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
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isDocx = /\.docx$/i.test(path);

  const open = async (mode: "preview" | "tab" | "download") => {
    if (loading) return;
    // Open the window during the click so browsers don't block it after signing.
    const tab = mode === "tab" ? window.open("about:blank", "_blank") : null;
    if (tab) tab.opener = null;
    setLoading(true); setError(null);
    try {
      const fresh = await resumeSignedUrl(path);
      if (mode === "preview") setUrl(fresh);
      else if (mode === "tab") {
        if (tab) tab.location.replace(fresh);
        else window.location.assign(fresh);
      } else {
        const response = await fetch(fresh);
        if (!response.ok) throw new Error("Couldn't download the resume.");
        const local = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = local; link.download = `${name}-resume.${isDocx ? "docx" : "pdf"}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(local), 1000);
      }
    } catch (e) {
      tab?.close(); setError(friendlyError(e, "Couldn't open the resume. Please try again."));
    } finally { setLoading(false); }
  };

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" disabled={loading} onClick={() => void open("preview")}><FileText className="size-4" />{loading ? "Opening…" : "View resume"}</Button>
        <Button size="sm" variant="outline" disabled={loading} onClick={() => void open("download")}><Download className="size-4" />Download</Button>
        <Button size="sm" variant="outline" disabled={loading} onClick={() => void open("tab")}><ExternalLink className="size-4" />Open in new tab</Button>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {url ? (isDocx ? <DocxPreview url={url} /> : (
        <iframe title={`Resume of ${name}`} src={url} className="h-[420px] w-full rounded-xl border border-border bg-background lg:h-full lg:min-h-[420px]" />
      )) : null}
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
