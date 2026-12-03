import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { useSessionInfo } from "@/lib/auth";
import { listSavedJobIds, setJobSaved } from "@/lib/db/saved-jobs";
import { friendlyError } from "@/lib/db/errors";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function SaveJobButton({ jobId, title, initialSaved, notify = false }: { jobId: string; title: string; initialSaved?: boolean; notify?: boolean }) {
  const { data: session } = useSessionInfo();
  const [prompt, setPrompt] = useState(false);
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["candidate", "saved-ids", session?.userId], queryFn: listSavedJobIds, enabled: !!session });
  // Optimistic: the heart flips at once and the button is never locked while the saved list loads (Aron C15: "not clickable").
  const [local, setLocal] = useState<boolean | null>(null);
  const serverSaved = query.data ? query.data.includes(jobId) : (initialSaved ?? false);
  const saved = local ?? serverSaved;
  const mutation = useMutation({
    mutationFn: (next: boolean) => setJobSaved(jobId, next),
    onMutate: (next) => setLocal(next),
    onSuccess: async (_d, next) => { if (notify) toast.success(next ? "Job saved" : "Job removed from saved jobs"); await qc.invalidateQueries({ queryKey: ["candidate"] }); setLocal(null); },
    onError: (e) => { setLocal(null); void qc.invalidateQueries({ queryKey: ["candidate", "saved-ids"] }); toast.error(/duplicate|already/i.test(String((e as Error)?.message)) ? "Job saved" : friendlyError(e)); },
  });
  return <Popover open={prompt} onOpenChange={setPrompt}><PopoverTrigger asChild>
    <Button data-tour="save-job" variant="ghost" size="icon" className={cn("relative z-10 size-11 shrink-0", saved && "text-primary")} aria-label={`${saved ? "Unsave" : "Save"} ${title}`} aria-pressed={saved} disabled={mutation.isPending} onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!session) setPrompt(true); else mutation.mutate(!saved); }}>
      <Heart className={cn("size-4", saved && "fill-current")} aria-hidden />
    </Button>
  </PopoverTrigger><PopoverContent className="w-64"><p className="text-sm text-muted-foreground">Sign in to save this job.</p><Button asChild className="mt-3 w-full"><Link to="/login" search={{ redirect: "/candidate/saved" }}>Sign in</Link></Button></PopoverContent></Popover>;
}