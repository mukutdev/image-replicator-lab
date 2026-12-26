import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { fmtDate } from "@/components/admin/AdminKit";
import { ListState } from "@/components/admin/LiveAdmin";
import { adminAssistantQuery, saveAssistantAnswer, validAssistantLink, type AssistantAnswer } from "@/lib/assistant-answers";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/assistant")({ head: () => pageHead("Admin · Chat answers", "Edit the approved answers of the Ask JobsAnytime chat."), component: Page });

const REASON: Record<string, string> = { no_match: "No approved answer", no_jobs: "No matching jobs", catch_all: "Asked for something else" };

function Page() {
  const { session } = Route.useRouteContext();
  const query = useQuery(adminAssistantQuery(session.userId));
  const [tab, setTab] = useState<"answers" | "unanswered">("answers");
  const [filter, setFilter] = useState("");
  const answers = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const list = query.data?.answers ?? [];
    return f ? list.filter((a) => `${a.n} ${a.question} ${a.answer}`.toLowerCase().includes(f)) : list;
  }, [query.data, filter]);
  const toConfirm = query.data?.answers.filter((a) => a.needs_confirm).length ?? 0;
  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader title="Chat answers" description="The Ask JobsAnytime chat only ever shows these approved answers, word for word, with their one link. Questions it couldn't answer are listed so you can add or improve answers." />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={tab === "answers" ? "default" : "outline"} onClick={() => setTab("answers")}>Approved answers ({query.data?.answers.length ?? 0})</Button>
        <Button size="sm" variant={tab === "unanswered" ? "default" : "outline"} onClick={() => setTab("unanswered")}>Not answered ({query.data?.unanswered.length ?? 0})</Button>
      </div>
      <ListState loading={query.isLoading} error={query.error} retry={query.refetch} />
      {query.data && tab === "answers" ? (
        <>
          {toConfirm ? <p className="rounded-lg border border-warning-dot/30 bg-warning-bg px-3 py-2 text-sm text-warning-fg">{toConfirm} answer{toConfirm === 1 ? "" : "s"} marked “Please confirm”. Check the wording, then turn the mark off.</p> : null}
          <Input aria-label="Filter answers" placeholder="Filter by number or words…" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-sm" />
          <ul className="space-y-3">{answers.map((a) => <AnswerRow key={a.n} a={a} userId={session.userId} />)}</ul>
        </>
      ) : null}
      {query.data && tab === "unanswered" ? (
        query.data.unanswered.length ? (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {query.data.unanswered.map((u, i) => (
              <li key={i} className="p-4">
                <p className="text-ink">{u.question}</p>
                <p className="mt-1 text-xs text-muted-foreground">{[REASON[u.reason ?? ""] ?? u.reason, u.page, fmtDate(u.created_at)].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Nothing yet. Questions the chat can't answer will show here.</p>
      ) : null}
    </PageContainer>
  );
}

function AnswerRow({ a, userId }: { a: AssistantAnswer; userId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(a);
  const save = useMutation({
    mutationFn: (v: AssistantAnswer) => saveAssistantAnswer(v),
    onSuccess: () => { toast.success(`Answer ${a.n} saved`); setOpen(false); void qc.invalidateQueries({ queryKey: adminAssistantQuery(userId).queryKey }); },
    onError: (e) => toast.error((e as Error).message),
  });
  const linkOk = validAssistantLink(draft.link_to ?? "");
  return (
    <li className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-ink"><span className="text-muted-foreground">{a.n}.</span> {a.question}</p>
          {!open ? <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{a.answer}</p> : null}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {a.link_to ? <Badge variant="outline">{a.link_label ?? "Link"} → {a.link_to}</Badge> : null}
            {a.cards ? <Badge variant="outline">Shows live jobs</Badge> : null}
            {a.needs_confirm ? <Badge className="bg-warning-bg text-warning-fg hover:bg-warning-bg">Please confirm</Badge> : null}
            {!a.enabled ? <Badge variant="secondary">Off</Badge> : null}
          </div>
        </div>
        {!open ? <Button size="sm" variant="outline" onClick={() => { setDraft(a); setOpen(true); }}>Edit</Button> : null}
      </div>
      {open ? (
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(draft); }}>
          <label className="block space-y-1 text-sm"><span className="font-medium">Question</span>
            <Input value={draft.question} maxLength={200} onChange={(e) => setDraft({ ...draft, question: e.target.value })} /></label>
          <label className="block space-y-1 text-sm"><span className="font-medium">Answer (shown word for word)</span>
            <Textarea rows={4} maxLength={1200} value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-sm"><span className="font-medium">Button text</span>
              <Input value={draft.link_label ?? ""} maxLength={40} onChange={(e) => setDraft({ ...draft, link_label: e.target.value })} /></label>
            <label className="block space-y-1 text-sm"><span className="font-medium">Button goes to (page on this site)</span>
              <Input value={draft.link_to ?? ""} maxLength={200} placeholder="/post-a-job" aria-invalid={!linkOk} onChange={(e) => setDraft({ ...draft, link_to: e.target.value })} />
              {!linkOk ? <span className="text-xs text-destructive">Start with / (for example /jobs?type=part_time).</span> : null}</label>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm">
            <label className="flex items-center gap-2"><Switch checked={draft.enabled} onCheckedChange={(v) => setDraft({ ...draft, enabled: v })} />In use</label>
            <label className="flex items-center gap-2"><Switch checked={draft.needs_confirm} onCheckedChange={(v) => setDraft({ ...draft, needs_confirm: v })} />Please confirm</label>
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={save.isPending || !linkOk || !draft.question.trim() || !draft.answer.trim()}>{save.isPending ? "Saving…" : "Save"}</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)} disabled={save.isPending}>Cancel</Button>
          </div>
        </form>
      ) : null}
    </li>
  );
}
