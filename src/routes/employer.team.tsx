import { useState } from "react";
import { notFound, createFileRoute, Link } from "@tanstack/react-router";
import { Mail, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { pageHead } from "@/lib/seo";
import { findPlan } from "@/config/plans";
import { useAccount } from "@/lib/employer-account";

export const Route = createFileRoute("/employer/team")({
  // Postponed for launch: page hidden (shows "not found"); code kept for later.
  beforeLoad: () => { throw notFound(); },
  head: () => pageHead("Team", "Invite recruiters and manage who can use your company account."),
  component: TeamPage,
});

interface Member { id: string; name: string; email: string; role: "Owner" | "Recruiter"; lastActive: string }

const initial: Member[] = [
  { id: "m1", name: "Yosef Adler", email: "yosef@lakewoodhome.com", role: "Owner", lastActive: "Active now" },
  { id: "m2", name: "Chana Levy", email: "chana@lakewoodhome.com", role: "Recruiter", lastActive: "2 hours ago" },
];

function TeamPage() {
  const account = useAccount();
  const limit = account.plan?.id === "recruiter_agency" ? 99 : account.plan ? 5 : 2;
  const planName = account.plan ? findPlan(account.plan.id).name : "Pay per post";
  const [members, setMembers] = useState(initial);
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [del, setDel] = useState<Member | null>(null);
  const full = members.length >= limit;

  const invite = () => {
    const e = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(e)) return setErr("Enter a valid email address");
    if (members.some((m) => m.email === e)) return setErr("This person is already on your team");
    setMembers((m) => [...m, { id: `m${Date.now()}`, name: e.split("@")[0]!, email: e, role: "Recruiter", lastActive: "Invite sent" }]);
    setEmail(""); setErr(""); toast.success(`Invite sent to ${e}`);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Team" description="People who can post jobs and message candidates for your company." />

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="nums font-semibold text-ink">{members.length} of {limit} seats used</p>
          <span className="text-sm text-muted-foreground">{planName}</span>
        </div>
        <Progress value={(members.length / limit) * 100} className="mt-3 h-2" />
        {full ? (
          <div className="mt-4 flex flex-col gap-3 rounded-lg border border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink">All seats are used. Start or upgrade a monthly plan to add more team members.</p>
            <Button asChild size="sm"><Link to="/employer/billing">See plans</Link></Button>
          </div>
        ) : (
          <div className="mt-4">
            <p className="text-sm font-semibold text-ink">Invite team member</p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input type="email" placeholder="name@company.com" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} aria-invalid={!!err} />
              <Button onClick={invite}><UserPlus className="size-4" />Send invite</Button>
            </div>
            {err ? <p className="mt-1 text-sm text-destructive">{err}</p> : null}
          </div>
        )}
      </section>

      <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
        {members.map((m) => (
          <li key={m.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{m.name}</p>
              <p className="flex items-center gap-1 truncate text-sm text-muted-foreground"><Mail className="size-3.5" />{m.email}</p>
            </div>
            <span className="w-fit rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-ink">{m.role}</span>
            <span className="text-sm text-muted-foreground sm:w-28">{m.lastActive}</span>
            {m.role === "Owner" ? <span className="hidden w-9 sm:block" /> : (
              <Button variant="ghost" size="icon" aria-label={`Remove ${m.name}`} onClick={() => setDel(m)}><Trash2 className="size-4" /></Button>
            )}
          </li>
        ))}
      </ul>

      <AlertDialog open={!!del} onOpenChange={(v) => !v && setDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {del?.name}?</AlertDialogTitle>
            <AlertDialogDescription>They will lose access to your company's jobs, candidates and messages.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (del) { setMembers((ms) => ms.filter((x) => x.id !== del.id)); toast.success(`${del.name} removed`); } setDel(null); }}>Remove member</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
