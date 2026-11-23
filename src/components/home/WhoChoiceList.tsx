import { ArrowRight, Briefcase, Building2, Users } from "lucide-react";
import { GUEST_POST_PATH } from "@/lib/hiring-path";
import { WHO_CHOICES, type WhoChoice } from "@/lib/who-popup";
import { useWhoChoice } from "@/components/home/useWhoChoice";
import { cn } from "@/lib/utils";

const ICONS = { seeker: Briefcase, hire: Building2, recruiter: Users } as const;
const HREF: Record<WhoChoice, string> = { seeker: "/job-seekers", hire: GUEST_POST_PATH, recruiter: "/signup?as=recruiter" };

/** The three "Who are you?" choices as large tap targets (real links, routed through one handler). */
export function WhoChoiceList({ variant = "cards", onChosen }: { variant?: "cards" | "list"; onChosen?: () => void }) {
  const choose = useWhoChoice();
  return (
    <ul className={cn("grid gap-3", variant === "cards" ? "md:grid-cols-3" : "")}>
      {WHO_CHOICES.map((c) => {
        const Icon = ICONS[c.id];
        return (
          <li key={c.id}>
            <a
              href={HREF[c.id]}
              onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onChosen?.(); void choose(c.id); }}
              className={cn(
                "group flex h-full items-center gap-4 rounded-2xl border border-border bg-surface text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                variant === "cards" ? "p-5 md:flex-col md:items-start md:p-6" : "min-h-16 p-4",
              )}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-6" aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold text-ink">{c.label}</span>
                {variant === "cards" ? <span className="mt-1 block text-sm text-muted-foreground">{c.hint}</span> : null}
              </span>
              <ArrowRight className={cn("size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5", variant === "cards" && "md:hidden")} aria-hidden />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
