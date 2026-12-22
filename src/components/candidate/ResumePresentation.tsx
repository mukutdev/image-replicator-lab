import { type ReactNode } from "react";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRange, type ResumeContent } from "@/lib/resume-builder";
import { resumeStrength } from "@/lib/resume-strength";
import { resumeAccentStyle, resumeFont } from "./ResumeDesignPicker";

export function ResumeStrengthCard({
  content,
  onGoTo,
}: {
  content: ResumeContent;
  onGoTo: (id: string) => void;
}) {
  const r = resumeStrength(content);
  return (
    <section
      className="flex items-center gap-4 rounded-xl border border-border bg-card p-4"
      aria-label="Resume strength"
    >
      <div className="relative size-16 shrink-0">
        <svg viewBox="0 0 64 64" className="size-16 -rotate-90" aria-hidden>
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            className="text-muted"
          />
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            pathLength="100"
            strokeDasharray={`${r.score} 100`}
            strokeLinecap="round"
            className="text-primary"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold text-ink">
          {r.score}
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">Resume strength · {r.label}</p>
        {r.missing.length ? (
          <>
            <ul className="mt-1 space-y-0.5">
              {r.missing.slice(0, 3).map((m) => (
                <li key={m.text}>
                  <Button
                    variant="link"
                    className="h-auto min-h-8 justify-start whitespace-normal px-0 text-left text-xs"
                    onClick={() => onGoTo(m.section)}
                  >
                    +{m.points} · {m.text} →
                  </Button>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-muted-foreground">
              "Improve" polishes your wording. It never adds jobs, numbers or skills you didn't give
              — add those yourself to raise the score.
            </p>
          </>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">Your resume covers every section.</p>
        )}
      </div>
    </section>
  );
}

export function ResumePaper({
  c,
  highlight,
}: {
  c: ResumeContent;
  highlight?: Set<string> | undefined;
}) {
  const hl = (key: string, node: ReactNode) =>
    highlight?.has(key) ? (
      <mark className="rounded-sm bg-proposal text-inherit">{node}</mark>
    ) : (
      node
    );
  const contact = [c.email, c.phone, c.location, ...c.links].filter((s) => s.trim());
  const modern = c.template === "modern";
  const Title = ({ children }: { children: ReactNode }) => (
    <h3 className="paper-section-title">{children}</h3>
  );
  const experience = (
    <>
      {c.experience.length ? (
        <>
          <Title>Experience</Title>
          <div className="paper-entries">
            {c.experience.map((j, i) => (
              <div key={i} className="paper-entry">
                <div className="paper-row">
                  <strong>{j.title}</strong>
                  {!modern ? (
                    <span className="paper-date">{formatRange(j.start, j.end, j.current)}</span>
                  ) : null}
                </div>
                <p className="paper-meta">
                  {[
                    j.company,
                    j.location,
                    ...(modern ? [formatRange(j.start, j.end, j.current)] : []),
                  ]
                    .filter(Boolean)
                    .join(" | ")}
                </p>
                <ul className="paper-bullets">
                  {j.bullets
                    .filter((b) => b.trim())
                    .map((b, k) => (
                      <li key={k}>{hl(`job:${i}`, b)}</li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
  const education = (
    <>
      {c.education.length ? (
        <>
          <Title>Education</Title>
          <div className="paper-entries">
            {c.education.map((e, i) => {
              const degree = [e.degree, e.field].filter((s) => s.trim()).join(", ");
              return (
                <div key={i} className="paper-entry">
                  <div className="paper-row">
                    <strong>{degree || e.school}</strong>
                    <span className="paper-date">{formatRange(e.start, e.end, false)}</span>
                  </div>
                  {degree && e.school ? <p className="paper-meta">{e.school}</p> : null}
                </div>
              );
            })}
          </div>
        </>
      ) : null}
    </>
  );
  const list = (title: string, values: string[], key?: string) =>
    values.length ? (
      <>
        <Title>{title}</Title>
        {modern ? (
          <ul className="paper-bullets">
            {values.map((v, i) => (
              <li key={i}>{key ? hl(key, v) : v}</li>
            ))}
          </ul>
        ) : (
          <p>{key ? hl(key, values.join(" • ")) : values.join(" • ")}</p>
        )}
      </>
    ) : null;
  return (
    <article
      aria-label="Resume preview"
      style={resumeAccentStyle(c.accent)}
      className={`resume-paper resume-${c.template} resume-font-${resumeFont(c)}`}
    >
      {!c.name && !c.summary && !c.experience.length ? (
        <div className="paper-empty">
          <FileText />
          <p>Your resume preview appears here as you type.</p>
        </div>
      ) : null}
      <header className="paper-header">
        {c.name ? <h2>{c.template === "executive" ? c.name.toUpperCase() : c.name}</h2> : null}
        {c.headline ? <p className="paper-headline">{hl("headline", c.headline)}</p> : null}
        {!modern && contact.length ? (
          <p className="paper-contact">
            {contact.join(c.template === "executive" ? " • " : " | ")}
          </p>
        ) : null}
      </header>
      <div className="paper-body">
        {modern ? (
          <aside className="paper-sidebar">
            {contact.length ? (
              <>
                <Title>Contact</Title>
                <div className="paper-contacts">
                  {contact.map((s, i) => (
                    <p key={i}>{s}</p>
                  ))}
                </div>
              </>
            ) : null}
            {education}
            {list("Skills", c.skills, "skills")}
            {list("Certifications", c.certifications)}
            {list("Languages", c.languages)}
          </aside>
        ) : null}
        <div className="paper-main">
          {c.summary ? (
            <>
              <Title>
                {modern
                  ? "Profile"
                  : c.template === "executive"
                    ? "Professional Summary"
                    : "Summary"}
              </Title>
              <p className="paper-summary">{hl("summary", c.summary)}</p>
            </>
          ) : null}
          {experience}
          {!modern ? (
            <>
              {education}
              {list("Skills", c.skills, "skills")}
              {list("Certifications", c.certifications)}
              {list("Languages", c.languages)}
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}
