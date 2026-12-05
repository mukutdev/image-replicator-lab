import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, FileUp, PenLine, Sparkles } from "lucide-react";
import { rememberReturnTo, useSessionInfo } from "@/lib/auth";
import { RESUME_ACTIONS, resumeHubTarget, type ResumeStart } from "@/lib/resume-hub";
import { cn } from "@/lib/utils";

const ICONS: Record<ResumeStart, typeof FileUp> = { upload: FileUp, guided: Sparkles, edit: PenLine };
export const hubCardClass = "group flex h-full min-h-24 items-center gap-4 rounded-2xl border border-border bg-surface p-5 text-left shadow-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-6";

/** Upload / Build / Edit resume: one click for job seekers, sign-up-then-return for visitors, a hint for employers. */
export function ResumeHubCards({ className }: { className?: string }) {
  const { data: session } = useSessionInfo();
  const navigate = useNavigate();
  const [hint, setHint] = useState(false);
  const roles = session?.roles;
  return (
    <div className={className}>
      <ul className={`grid gap-3 ${roles ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        {RESUME_ACTIONS.filter((a) => roles || a.start !== "edit").map((a) => {
          const Icon = ICONS[a.start];
          const target = resumeHubTarget(roles, a.start);
          const body = <>
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-6" aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block text-lg font-semibold text-ink">{a.title}</span><span className="mt-0.5 block text-sm text-muted-foreground">{a.text}</span></span>
            <ArrowRight className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden />
          </>;
          return (
            <li key={a.start}>
              {target.kind === "guest" ? (
                <Link to={target.to} className={hubCardClass}>{body}</Link>
              ) : target.kind === "go" ? (
                <Link to={target.to} search={target.search} className={hubCardClass}>{body}</Link>
              ) : target.kind === "signup" ? (
                <Link to="/signup" search={{ as: "seeker" }} className={hubCardClass}
                  onClick={(e) => { e.preventDefault(); rememberReturnTo(target.returnTo); void navigate({ to: "/signup", search: { as: "seeker" } }); }}>{body}</Link>
              ) : (
                <button type="button" className={cn(hubCardClass, "w-full")} aria-describedby="resume-switch-hint" onClick={() => setHint(true)}>{body}</button>
              )}
            </li>
          );
        })}
      </ul>
      {hint ? (
        <p id="resume-switch-hint" role="status" className="mt-3 rounded-xl border border-border bg-muted p-4 text-sm text-ink">
          Switch to a job seeker account to upload or build a resume. This account is set up for hiring.
        </p>
      ) : null}
    </div>
  );
}
