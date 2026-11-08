import { useState, type CSSProperties } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ACCENT_HEX, accentHex, type ResumeContent } from "@/lib/resume-builder";
import "@fontsource/inter/latin-400.css";
import "@fontsource/lato/latin-400.css";
import "@fontsource/merriweather/latin-400.css";
import "@fontsource/source-serif-4/latin-400.css";

export const resumeAccentStyle = (accent: string): CSSProperties => ({ "--resume-accent": accentHex(accent).hex } as CSSProperties);
export const resumeFont = (c: ResumeContent) => c.font ?? (c.template === "executive" ? "times" : "helvetica");
const templates = ["classic", "modern", "executive"] as const;
const fonts = [[null, "Template default"], ["helvetica", "Helvetica"], ["times", "Times"], ["inter", "Inter"], ["lato", "Lato"], ["merriweather", "Merriweather"], ["source-serif", "Source Serif"]] as const;
const name = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function MiniTemplate({ template }: { template: ResumeContent["template"] }) {
  return <span aria-hidden className={`resume-mini resume-mini-${template}`}><span className="mini-heading" /><span className="mini-body"><span className="mini-side" /><span className="mini-lines"><i /><i /><i /><i /><i /></span></span></span>;
}

export function ResumeDesignPicker({ content, onChange }: { content: ResumeContent; onChange: (p: Partial<ResumeContent>) => void }) {
  const [custom, setCustom] = useState(content.accent.startsWith("#"));
  const [hex, setHex] = useState(content.accent.startsWith("#") ? content.accent : accentHex(content.accent).hex);
  const [invalid, setInvalid] = useState(false);
  const validate = () => {
    const valid = /^#[0-9a-fA-F]{6}$/.test(hex.trim());
    setInvalid(!valid);
    if (valid) onChange({ accent: hex.trim() });
  };
  return <Popover><PopoverTrigger asChild><Button variant="outline" style={resumeAccentStyle(content.accent)} className="min-h-11 gap-2" aria-label="Design"><MiniTemplate template={content.template} />Design<ChevronDown /></Button></PopoverTrigger>
    <PopoverContent align="center" style={resumeAccentStyle(content.accent)} className="resume-look w-[380px] max-w-[calc(100vw-32px)] max-h-[calc(100dvh-100px)] overflow-y-auto rounded-xl p-4">
      <h2 className="mb-3 text-sm font-semibold">Template</h2>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Resume template">
        {templates.map((t) => <Button key={t} variant="ghost" aria-pressed={content.template === t} onClick={() => onChange({ template: t })} className={`h-auto flex-col gap-2 rounded-lg border p-2 ${content.template === t ? "border-primary ring-2 ring-primary" : "border-border"}`}><MiniTemplate template={t} /><span className="flex items-center gap-1 text-xs">{name(t)}{content.template === t ? <Check /> : null}</span></Button>)}
      </div>
      <h2 className="mb-2 mt-4 text-sm font-semibold">Font</h2>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Resume font">{fonts.map(([font, label]) => <Button key={font ?? "default"} variant="outline" aria-pressed={content.font === font} onClick={() => onChange({ font })} className={`min-h-11 justify-between px-2 text-sm resume-font-${font ?? resumeFont({ ...content, font: null })} ${content.font === font ? "border-primary bg-primary/10" : ""}`}>{label}{content.font === font ? <Check className="size-4 shrink-0" /> : null}</Button>)}</div>
      <h2 className="mb-2 mt-4 text-sm font-semibold">Colour</h2>
      <div className="flex justify-between gap-1" role="group" aria-label="Accent colour">
        {(Object.keys(ACCENT_HEX) as Array<keyof typeof ACCENT_HEX>).map((a) => <Button key={a} variant="ghost" size="icon" title={name(a)} aria-label={name(a)} aria-pressed={content.accent === a} style={resumeAccentStyle(a)} className={`resume-swatch size-9 min-h-0! rounded-full ${content.accent === a ? "ring-2 ring-ring ring-offset-2" : ""}`} onClick={() => { setCustom(false); setInvalid(false); onChange({ accent: a }); }}>{content.accent === a ? <Check /> : null}</Button>)}
        <Button variant="ghost" size="icon" title="Custom" aria-label="Custom colour" aria-pressed={content.accent.startsWith("#")} style={content.accent.startsWith("#") ? resumeAccentStyle(content.accent) : undefined} className={`size-9 min-h-0! rounded-full ${content.accent.startsWith("#") ? "resume-swatch ring-2 ring-ring ring-offset-2" : "resume-custom-swatch"}`} onClick={() => { setCustom(true); setHex(content.accent.startsWith("#") ? content.accent : accentHex(content.accent).hex); }}>{content.accent.startsWith("#") ? <Check /> : null}</Button>
      </div>
      {custom ? <div className="mt-3"><div className="flex items-center gap-2"><input type="color" aria-label="Pick custom colour" value={/^#[0-9a-fA-F]{6}$/.test(hex) ? hex : accentHex(content.accent).hex} className="h-11 w-11 shrink-0 rounded-md border border-input bg-background p-1" onChange={(e) => { setHex(e.target.value); setInvalid(false); onChange({ accent: e.target.value }); }} /><Input aria-label="Custom hex colour" value={hex} maxLength={7} onChange={(e) => setHex(e.target.value)} onBlur={validate} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); validate(); } }} aria-invalid={invalid} /></div>{invalid ? <p className="mt-1 text-xs text-destructive" role="alert">Use a colour like #1D4ED8</p> : null}</div> : null}
      {accentHex(content.accent).darkened ? <p className="mt-2 text-xs text-muted-foreground">Very light colours are made a little darker so text stays readable.</p> : null}
      <h2 className="mb-2 mt-4 text-sm font-semibold">Page</h2>
      <label className="flex min-h-11 items-center justify-between gap-2 text-sm font-medium">Fit on one page<Switch checked={content.fit_one_page} onCheckedChange={(fit_one_page) => onChange({ fit_one_page })} /></label>
      <p className="mt-1 text-xs text-muted-foreground">Shrinks the text a little so it fits on one page.</p>
    </PopoverContent>
  </Popover>;
}