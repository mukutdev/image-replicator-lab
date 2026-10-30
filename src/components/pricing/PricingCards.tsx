import type { ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { money, packPerPost, usePricing, type MonthlyPlanId, type PostTier } from "@/config/plans";

function Li({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <li className={cn("flex gap-2", muted && "text-muted-foreground")}>{muted ? <Lock className="mt-0.5 size-4 shrink-0" /> : <Check className="mt-0.5 size-4 shrink-0 text-primary" />}{children}</li>;
}

/** Free / Standard / Featured posts. */
export function PostCards({ selected, action, disabled }: { selected?: PostTier | null; action: (id: PostTier) => ReactNode; disabled?: Partial<Record<PostTier, string>> }) {
  const p = usePricing();
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {(["free", "standard", "featured"] as const).map((id) => {
        const t = p.posts[id];
        return (
          <div key={id} className={cn("flex flex-col rounded-xl border bg-surface p-5", selected === id ? "border-primary ring-2 ring-primary/30" : id === "featured" ? "border-featured" : "border-border")}>
            <h3 className="text-lg font-semibold text-ink">{t.name}</h3>
            <p className="nums mt-2 text-3xl font-bold text-ink">{t.price ? money(t.price) : "Free"}</p>
            <p className="text-xs text-muted-foreground">One-time · {t.days} days</p>
            <ul className="mt-4 space-y-2 text-sm text-foreground">
              {t.includes.map((f) => <Li key={f}>{f}</Li>)}
              {id === "free" ? <><Li>First <span className="nums">{p.freeUnlockedResumes}</span> matched resumes unlocked</Li><Li muted>No WhatsApp distribution</Li><Li muted>No voice/video interviews</Li></> : null}
            </ul>
            <div className="flex-1" />
            {disabled?.[id] ? <p className="mt-4 rounded-lg bg-featured/10 p-2 text-xs text-ink">{disabled[id]}</p> : null}
            <div className="mt-4">{action(id)}</div>
          </div>
        );
      })}
    </div>
  );
}

/** The 3-post pack. */
export function PackCard({ selected, action }: { selected?: boolean; action: ReactNode }) {
  const { pack, posts } = usePricing();
  return (
    <div className={cn("flex flex-col rounded-xl border bg-surface p-5", selected ? "border-primary ring-2 ring-primary/30" : "border-border")}>
      <h3 className="text-lg font-semibold text-ink">{pack.name}</h3>
      <p className="nums mt-2 text-3xl font-bold text-ink">{money(pack.price)}</p>
      <p className="nums text-xs text-muted-foreground">One-time · {money(packPerPost())} per post</p>
      <ul className="mt-4 space-y-2 text-sm text-foreground">
        <Li><span className="nums">{pack.posts}</span> {posts[pack.usableOn].name}s</Li>
        <Li>Credits never expire</Li>
      </ul>
      <div className="mt-4">{action}</div>
    </div>
  );
}

/** Employer Monthly / Recruiter Pro / Recruiter Agency. */
export function MonthlyCards({ selected, action }: { selected?: MonthlyPlanId | null; action: (id: MonthlyPlanId) => ReactNode }) {
  const { monthly } = usePricing();
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {monthly.map((p) => (
        <div key={p.id} className={cn("flex flex-col rounded-xl border bg-surface p-5", selected === p.id ? "border-primary ring-2 ring-primary/30" : "border-border")}>
          <h3 className="text-lg font-semibold text-ink">{p.name}</h3>
          <p className="nums mt-2 text-3xl font-bold text-ink">{money(p.price)}<span className="text-sm font-normal text-muted-foreground"> / month</span></p>
          <ul className="mt-4 space-y-2 text-sm text-foreground">
            {p.includes.map((f) => <Li key={f}>{f}</Li>)}
            {p.id !== "recruiter_agency" ? <Li muted>No candidate search or contacting</Li> : null}
          </ul>
          <div className="flex-1" />
          <div className="mt-4">{action(p.id)}</div>
        </div>
      ))}
    </div>
  );
}
