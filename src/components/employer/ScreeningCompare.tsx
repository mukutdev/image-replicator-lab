import { Info, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ApplicantAvatar } from "./ApplicantAvatar";
import { applicantName } from "@/lib/applicant-name";
import { FIT_CHIP, RATING_CHIP, type PrescreenResult, type CompareResult } from "@/lib/prescreen";
import { cn } from "@/lib/utils";

export function ScreeningCompare({ rows, recommendation }: { rows: PrescreenResult[]; recommendation?: CompareResult | undefined }) {
  const requirements = [...new Set(rows.flatMap(row => row.scorecard.map(entry => entry.requirement)))];
  return <div className="space-y-4">
    {recommendation ? <div><details open className="rounded-lg border border-primary/40 bg-primary/5 p-4"><summary className="cursor-pointer font-semibold text-ink"><Sparkles className="mr-2 inline size-4 text-primary" />Recommendation</summary><p className="mt-2 font-semibold text-ink">{recommendation.recommended_session_id ? recommendation.headline : "No clear winner – see the details below."}</p>{!recommendation.recommended_session_id && recommendation.headline ? <p className="mt-1 text-sm">{recommendation.headline}</p> : null}{([["Why", recommendation.why], ["Check before deciding", recommendation.verify_next], ["Missing information", recommendation.missing_info]] as const).map(([label, list]) => list.length ? <details key={label} open={label === "Why"} className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-ink">{label}</summary><ul className="mt-1 list-disc space-y-1 pl-5">{list.map((text, i) => <li key={i}>{text}</li>)}</ul></details> : null)}</details><p className="mt-2 text-xs text-muted-foreground">AI suggestion based on job-related answers and profile facts. You make the final decision.</p></div> : null}
    <div className="max-h-[70dvh] overflow-auto rounded-lg border border-border" tabIndex={0} aria-label="Interview comparison">
      <table className="w-full table-fixed text-left text-xs sm:text-sm">
        <thead className="sticky top-0 z-10 bg-surface"><tr><th className="w-1/4 border-b border-border p-2 align-top">Requirement</th>{rows.map(row => {
          const ai = recommendation?.candidates.find(candidate => candidate.session_id === row.session_id);
          const best = recommendation?.recommended_session_id === row.session_id;
          return <th key={row.session_id} className={cn("border-b border-l border-border p-2 align-top", best && "bg-match-strong/30")}><div className="flex flex-col gap-2"><ApplicantAvatar name={row.candidate_name} className="size-8" /><span className="break-words font-semibold text-ink">{applicantName(row.candidate_name)}</span>{ai ? <span className={cn("w-fit rounded-full px-2 py-1 text-[11px]", FIT_CHIP[ai.fit].className)}>{FIT_CHIP[ai.fit].label}</span> : null}{best ? <span className="w-fit rounded-full bg-match-strong px-2 py-1 text-[11px] text-match-strong-foreground">Best match</span> : null}</div></th>;
        })}</tr></thead>
        <tbody>{requirements.map(requirement => <tr key={requirement} className="border-b border-border"><th className="break-words p-2 font-medium text-ink">{requirement}</th>{rows.map(row => { const entry = row.scorecard.find(item => item.requirement === requirement); const chip = entry ? RATING_CHIP[entry.rating] : null; return <td key={row.session_id} className="border-l border-border p-2 align-top"><div className="flex flex-wrap items-center gap-1">{chip ? <span className={cn("rounded-full px-2 py-1 text-[11px] font-semibold", chip.className)}>{chip.label}</span> : <span className="text-muted-foreground">–</span>}{entry?.evidence ? <Popover><PopoverTrigger asChild><Button variant="ghost" size="icon" className="size-8" aria-label={`Evidence for ${applicantName(row.candidate_name)}: ${requirement}`} title={entry.evidence}><Info className="size-4" /></Button></PopoverTrigger><PopoverContent className="max-w-[calc(100vw-2rem)] text-sm">“{entry.evidence}”</PopoverContent></Popover> : null}</div></td>; })}</tr>)}
          {(["Strengths", "Gaps", "Risks"] as const).map(label => <tr key={label} className="border-b border-border"><th className="p-2 align-top font-medium text-ink">{label}</th>{rows.map(row => { const ai = recommendation?.candidates.find(candidate => candidate.session_id === row.session_id); const list = ai?.[label === "Strengths" ? "strengths" : label === "Gaps" ? "gaps" : "risks"] ?? []; return <td key={row.session_id} className="break-words border-l border-border p-2 align-top">{list.length ? <ul className="list-disc space-y-1 pl-3">{list.map((text, i) => <li key={i}>{text}</li>)}</ul> : <span className="text-muted-foreground">–</span>}</td>; })}</tr>)}
          <tr><th className="p-2 align-top font-medium text-ink">Summary</th>{rows.map(row => <td key={row.session_id} className="border-l border-border p-2 align-top">{row.summary ? <details><summary className="cursor-pointer text-primary">Show summary</summary><p className="mt-2 break-words text-foreground">{row.summary}</p></details> : "–"}</td>)}</tr>
        </tbody>
      </table>
    </div>
  </div>;
}