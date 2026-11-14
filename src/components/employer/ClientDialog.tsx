import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addClient, updateClient, CLIENT_NAME_MAX, CLIENT_NOTES_MAX, clientNameSchema, clientNotesSchema, type AgencyClient } from "@/lib/agency-clients";
import { friendlyError } from "@/lib/db/errors";

/** Add/edit dialog for an agency client. onSaved gets the client id (new or edited). */
export function ClientDialog({ companyId, client, onClose, onSaved }: {
  companyId: string;
  client?: AgencyClient | undefined;
  onClose: () => void;
  onSaved?: ((id: string) => void) | undefined;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(client?.name ?? "");
  const [notes, setNotes] = useState(client?.notes ?? "");
  const [nameError, setNameError] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      const parsedName = clientNameSchema.safeParse(name);
      if (!parsedName.success) throw new Error(parsedName.error.issues[0]?.message ?? "Check the client name.");
      const parsedNotes = clientNotesSchema.safeParse(notes);
      if (!parsedNotes.success) throw new Error(parsedNotes.error.issues[0]?.message ?? "Check the notes.");
      const result = client ? await updateClient(client.id, parsedName.data, parsedNotes.data) : await addClient(companyId, parsedName.data, parsedNotes.data);
      if (!result) throw new Error("The client couldn't be saved. Please try again.");
      return result.id;
    },
    onSuccess: (id) => {
      toast.success(client ? "Client saved" : "Client added");
      void qc.invalidateQueries({ queryKey: ["employer", "agency-clients"] });
      onSaved?.(id);
      onClose();
    },
    onError: (e) => {
      const msg = friendlyError(e);
      if (msg.toLowerCase().includes("character") || msg.toLowerCase().includes("name")) setNameError(msg);
      toast.error(msg);
    },
  });

  const submit = () => {
    setNameError("");
    const parsed = clientNameSchema.safeParse(name);
    if (!parsed.success) { setNameError(parsed.error.issues[0]?.message ?? "Check the client name."); return; }
    save.mutate();
  };

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{client ? "Edit client" : "Add client"}</DialogTitle>
          <DialogDescription>{client ? "Update this client's details." : "Add a company you hire for."}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="client-name">Client name</Label>
            <Input id="client-name" maxLength={CLIENT_NAME_MAX} value={name} autoFocus onChange={(e) => { setName(e.target.value); setNameError(""); }} aria-invalid={!!nameError} />
            {nameError ? <span role="alert" className="block text-xs text-destructive">{nameError}</span> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="client-notes">Private notes (optional)</Label>
            <Textarea id="client-notes" rows={3} maxLength={CLIENT_NOTES_MAX} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <p className="text-xs text-muted-foreground">Only your team sees this.</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={save.isPending} loadingText="Saving…" onClick={submit}>{client ? "Save changes" : "Add client"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
