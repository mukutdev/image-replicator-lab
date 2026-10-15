import { useState } from "react";
import { notFound, createFileRoute } from "@tanstack/react-router";
import { Ban, Building2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/candidate/contacts")({
  // Postponed for launch: page hidden (shows "not found"); code kept for later.
  beforeLoad: () => { throw notFound(); },
  head: () => pageHead("Companies that contacted me", "See which employers reached out to you and block any company."),
  component: ContactsPage,
});

interface Contact { id: string; company: string; date: string; job: string; blocked: boolean }

const initial: Contact[] = [
  { id: "k1", company: "Lakewood Home Furnishings", date: "Oct 9, 2026", job: "Showroom Salesperson", blocked: false },
  { id: "k2", company: "Monsey Medical Group", date: "Oct 6, 2026", job: "Front Desk Coordinator", blocked: false },
  { id: "k3", company: "Five Towns Logistics", date: "Sep 30, 2026", job: "Warehouse Supervisor", blocked: false },
  { id: "k4", company: "Boro Park Appliance", date: "Sep 22, 2026", job: "Sales Associate", blocked: true },
];

function ContactsPage() {
  const [rows, setRows] = useState(initial);
  const [block, setBlock] = useState<Contact | null>(null);
  const set = (id: string, blocked: boolean) => setRows((r) => r.map((x) => (x.id === id ? { ...x, blocked } : x)));

  const action = (c: Contact) => c.blocked
    ? <Button size="sm" variant="ghost" onClick={() => { set(c.id, false); toast.success(`${c.company} unblocked`); }}><RotateCcw className="size-4" />Unblock</Button>
    : <Button size="sm" variant="outline" className="text-destructive" onClick={() => setBlock(c)}><Ban className="size-4" />Block this company</Button>;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Companies that contacted me" description="Employers who viewed or messaged you about a job." />
      <div className="hidden overflow-hidden rounded-xl border border-border bg-surface md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-5 py-3 font-semibold">Company</th><th className="px-3 py-3 font-semibold">Date</th><th className="px-3 py-3 font-semibold">Job</th><th className="px-3 py-3"><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((c) => (
              <tr key={c.id} className={cn(c.blocked && "opacity-60")}>
                <td className="px-5 py-4 font-semibold text-ink"><span className="flex items-center gap-2"><Building2 className="size-4 text-muted-foreground" />{c.company}{c.blocked ? <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">Blocked</span> : null}</span></td>
                <td className="nums px-3 py-4 text-muted-foreground">{c.date}</td>
                <td className="px-3 py-4 text-ink">{c.job}</td>
                <td className="px-3 py-4 text-right">{action(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {rows.map((c) => (
          <li key={c.id} className={cn("rounded-xl border border-border bg-surface p-4", c.blocked && "opacity-60")}>
            <p className="font-semibold text-ink">{c.company}{c.blocked ? <span className="ml-2 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">Blocked</span> : null}</p>
            <p className="text-sm text-muted-foreground">{c.job} · {c.date}</p>
            <div className="mt-3">{action(c)}</div>
          </li>
        ))}
      </ul>
      <AlertDialog open={!!block} onOpenChange={(v) => !v && setBlock(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Block {block?.company}?</AlertDialogTitle>
            <AlertDialogDescription>They won't see your profile or be able to message you. You can unblock them anytime.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (block) { set(block.id, true); toast.success(`${block.company} blocked`); } setBlock(null); }}>Block company</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
