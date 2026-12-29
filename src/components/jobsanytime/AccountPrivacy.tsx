import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { getMyCandidateProfile, upsertMyCandidateProfile } from "@/lib/db/profiles";
import { SUPPORT_EMAIL } from "@/config/settings";

/** Job seeker privacy switches in Settings (same fields as the Profile page). */
export function PrivacySwitches({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["candidate", "privacy", userId], queryFn: getMyCandidateProfile });
  const save = useMutation({
    mutationFn: (patch: { visible_to_employers?: boolean; share_contact?: boolean }) => upsertMyCandidateProfile(patch),
    onSuccess: () => { toast.success("Privacy settings saved"); void qc.invalidateQueries({ queryKey: ["candidate"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "That didn't save. Please try again."),
  });
  const visible = !!q.data?.visible_to_employers;
  const share = !!q.data?.share_contact;
  const rows = [
    { id: "pv-visible", on: visible, label: "Let employers find me", hint: "Your profile shows in candidate search. Your phone and email stay hidden there.", patch: (v: boolean) => ({ visible_to_employers: v }) },
    { id: "pv-share", on: share, label: "Share my phone and email when I apply", hint: "Off: employers you apply to reach you through JobsAnytime messages.", patch: (v: boolean) => ({ share_contact: v }) },
  ];
  return (
    <div className="space-y-4">
      {rows.map((r) => (
        <div key={r.id} className="flex items-start justify-between gap-4">
          <div className="min-w-0"><Label htmlFor={r.id}>{r.label}</Label><p className="mt-0.5 text-xs text-muted-foreground">{r.hint}</p></div>
          <Switch id={r.id} checked={r.on} disabled={q.isLoading || save.isPending} onCheckedChange={(v) => save.mutate(r.patch(v))} />
        </div>
      ))}
    </div>
  );
}

/** "Delete my account": opens an email to support with the request filled in (deletion is done by our team within 30 days, as the Privacy Policy says). */
export function DeleteAccountRequest({ email }: { email: string | null | undefined }) {
  const [open, setOpen] = useState(false);
  const subject = encodeURIComponent("Please delete my JobsAnytime account");
  const body = encodeURIComponent(`Hi,\n\nPlease delete my JobsAnytime account${email ? ` (${email})` : ""} and my information.\n\nThank you`);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">We delete your profile, resume and account details, and take you off job alerts and our WhatsApp and email lists, within 30 days. Send the request from the email on your account.</p>
      <Button variant="outline" className="text-destructive" onClick={() => setOpen(true)}>Delete my account</Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>This opens an email to {SUPPORT_EMAIL} with your request filled in. Send it from {email ?? "the email on your account"} and we'll delete everything within 30 days. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my account</AlertDialogCancel>
            <AlertDialogAction asChild><a href={`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`} onClick={() => setOpen(false)}>Write the email</a></AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
