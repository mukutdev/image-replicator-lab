import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatRange, type ResumeContent } from "@/lib/resume-builder";
import { resumeStrength } from "@/lib/resume-strength";

const templates = ["classic", "modern", "executive"] as const;
const accents = ["blue", "teal", "green", "navy", "burgundy", "charcoal"] as const;
const name = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function MiniTemplate({ template }: { template: ResumeContent["template"] }) {
  return <span aria-hidden className={`resume-mini resume-mini-${template}`}><span className="mini-heading" /><span className="mini-body"><span className="mini-side" /><span className="mini-lines"><i /><i /><i /><i /><i /></span></span></span>;
}

export function TemplatePicker({ content, onChange }: { content: ResumeContent; onChange: (p: Partial<ResumeContent>) => void }) {
  return <Popover><PopoverTrigger asChild><Button variant="outline" className={`resume-accent-${content.accent} min-h-11 gap-2`} aria-label="Template"><MiniTemplate template={content.template} />Template<ChevronDown /></Button></PopoverTrigger>
    <PopoverContent align="center" className={`resume-look resume-accent-${content.accent} w-[360px] max-w-[calc(100vw-32px)] rounded-xl p-4`}>
      <h2 className="mb-3 text-sm font-semibold">Choose a template</h2>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Resume template">
        {templates.map((t) => <Button key={t} variant="ghost" aria-pressed={content.template === t} onClick={() => onChange({ template: t })} className={`h-auto flex-col gap-2 rounded-xl border p-2 ${content.template === t ? "border-primary ring-2 ring-primary" : "border-border"}`}><MiniTemplate template={t} /><span className="flex items-center gap-1 text-xs">{name(t)}{content.template === t ? <Check /> : null}</span></Button>)}
      </div>
      <p className="mb-2 mt-4 text-xs font-medium text-ink">Accent colour</p>
      <div className="flex justify-between gap-1" role="group" aria-label="Accent colour">{accents.map((a) => <Button key={a} variant="ghost" size="icon" title={name(a)} aria-label={name(a)} aria-pressed={content.accent === a} className={`resume-swatch resume-accent-${a} size-9 min-h-0! rounded-full ${content.accent === a ? "ring-2 ring-ring ring-offset-2" : ""}`} onClick={() => onChange({ accent: a })}>{content.accent === a ? <Check /> : null}</Button>)}</div>
    </PopoverContent>
  </Popover>;
}

export function ResumeStrengthCard({ content, onGoTo }: { content: ResumeContent; onGoTo: (id: string) => void }) {
  const r = resumeStrength(content);
  return <section className="flex items-center gap-4 rounded-xl border border-border bg-card p-4" aria-label="Resume strength">
    <div className="relative size-16 shrink-0"><svg viewBox="0 0 64 64" className="size-16 -rotate-90" aria-hidden><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="5" className="text-muted" /><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="5" pathLength="100" strokeDasharray={`${r.score} 100`} strokeLinecap="round" className="text-primary" /></svg><span className="absolute inset-0 flex items-center justify-center text-lg font-semibold text-ink">{r.score}</span></div>
    <div className="min-w-0"><p className="text-sm font-semibold text-ink">Resume strength · {r.label}</p>{r.next ? <Button variant="link" className="h-auto min-h-11 justify-start px-0 text-left text-xs" onClick={() => r.next && onGoTo(r.next.section)}>{r.next.text} →</Button> : <p className="mt-1 text-xs text-muted-foreground">Your resume covers every section.</p>}</div>
  </section>;
}

export function ResumePaper({ c, highlight }: { c: ResumeContent; highlight?: Set<string> | undefined }) {
  const hl = (key: string, node: ReactNode) => highlight?.has(key) ? <mark className="rounded-sm bg-proposal text-inherit">{node}</mark> : node;
  const contact = [c.email, c.phone, c.location, ...c.links].filter((s) => s.trim());
  const modern = c.template === "modern";
  const Title = ({ children }: { children: ReactNode }) => <h3 className="paper-section-title">{children}</h3>;
  const experience = <>{c.experience.length ? <><Title>Experience</Title><div className="paper-entries">{c.experience.map((j, i) => <div key={i} className="paper-entry">
    <div className="paper-row"><strong>{j.title}</strong>{!modern ? <span className="paper-date">{formatRange(j.start, j.end, j.current)}</span> : null}</div>
    <p className="paper-meta">{[j.company, j.location, ...(modern ? [formatRange(j.start, j.end, j.current)] : [])].filter(Boolean).join(" | ")}</p>
    <ul className="paper-bullets">{j.bullets.filter((b) => b.trim()).map((b, k) => <li key={k}>{hl(`job:${i}`, b)}</li>)}</ul>
  </div>)}</div></> : null}</>;
  const education = <>{c.education.length ? <><Title>Education</Title><div className="paper-entries">{c.education.map((e, i) => {
    const degree = [e.degree, e.field].filter((s) => s.trim()).join(", ");
    return <div key={i} className="paper-entry"><div className="paper-row"><strong>{degree || e.school}</strong><span className="paper-date">{formatRange(e.start, e.end, false)}</span></div>{degree && e.school ? <p className="paper-meta">{e.school}</p> : null}</div>;
  })}</div></> : null}</>;
  const list = (title: string, values: string[], key?: string) => values.length ? <><Title>{title}</Title>{modern ? <ul className="paper-bullets">{values.map((v, i) => <li key={i}>{key ? hl(key, v) : v}</li>)}</ul> : <p>{key ? hl(key, values.join(" • ")) : values.join(" • ")}</p>}</> : null;
  return <article aria-label="Resume preview" className={`resume-paper resume-${c.template} resume-accent-${c.accent}`}>
    {!c.name && !c.summary && !c.experience.length ? <div className="paper-empty"><FileText /><p>Your resume preview appears here as you type.</p></div> : null}
    <header className="paper-header">{c.name ? <h2>{c.template === "executive" ? c.name.toUpperCase() : c.name}</h2> : null}{c.headline ? <p className="paper-headline">{hl("headline", c.headline)}</p> : null}{!modern && contact.length ? <p className="paper-contact">{contact.join(c.template === "executive" ? " • " : " | ")}</p> : null}</header>
    <div className="paper-body">{modern ? <aside className="paper-sidebar">{contact.length ? <><Title>Contact</Title><div className="paper-contacts">{contact.map((s, i) => <p key={i}>{s}</p>)}</div></> : null}{education}{list("Skills", c.skills, "skills")}{list("Certifications", c.certifications)}{list("Languages", c.languages)}</aside> : null}
      <div className="paper-main">{c.summary ? <><Title>{modern ? "Profile" : c.template === "executive" ? "Professional Summary" : "Summary"}</Title><p className="paper-summary">{hl("summary", c.summary)}</p></> : null}{experience}{!modern ? <>{education}{list("Skills", c.skills, "skills")}{list("Certifications", c.certifications)}{list("Languages", c.languages)}</> : null}</div>
    </div>
  </article>;
}

export function PaperPreview({ content, highlight }: { content: ResumeContent; highlight?: Set<string> | undefined }) {
  const [zoom, setZoom] = useState<"fit" | "100">("fit");
  const [size, setSize] = useState({ width: 0, height: 1056 });
  const [page, setPage] = useState(1);
  const viewport = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = viewport.current; const paper = sheet.current;
    if (!frame || !paper) return;
    const observer = new ResizeObserver(() => setSize({ width: frame.clientWidth, height: paper.scrollHeight }));
    observer.observe(frame); observer.observe(paper);
    return () => observer.disconnect();
  }, []);
  const scale = zoom === "100" ? 1 : Math.min(1, Math.max(0.1, (size.width - 32) / 816));
  const pages = Math.max(1, Math.ceil(size.height / 1056));
  return <div className="resume-preview-panel">
    <div className="flex items-center justify-between gap-2 pb-3"><p className="text-xs font-semibold text-muted-foreground">LIVE PREVIEW</p><div className="flex gap-1 rounded-lg border border-border bg-surface p-1" role="group" aria-label="Preview zoom">{(["fit", "100"] as const).map((z) => <Button key={z} size="sm" variant={zoom === z ? "secondary" : "ghost"} aria-pressed={zoom === z} onClick={() => setZoom(z)} className="min-h-8!">{z === "fit" ? "Fit" : "100%"}</Button>)}</div></div>
    <div ref={viewport} className="paper-viewport" onScroll={(e) => setPage(Math.min(pages, Math.floor(e.currentTarget.scrollTop / (1056 * scale + 16)) + 1))}>
      {Array.from({ length: pages }, (_, i) => <div key={i} className="paper-scaled-frame" style={{ width: 816 * scale, height: 1056 * scale }}><div className="paper-page-clip" style={{ transform: `scale(${scale})` }}><div ref={i === 0 ? sheet : undefined} aria-hidden={i > 0 ? true : undefined} style={{ transform: `translateY(${-1056 * i}px)` }}><ResumePaper c={content} highlight={highlight} /></div></div></div>)}
    </div>
    <p className="pt-3 text-center text-xs text-muted-foreground">Page {Math.min(page, pages)} of {pages}</p>
  </div>;
}