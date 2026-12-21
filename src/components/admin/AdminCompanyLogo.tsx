import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { updateCompany } from "@/lib/db/companies";
import { uploadLogo } from "@/lib/db/storage";

// Dec 21 (Aron): admins can add or replace an employer's logo from the employer panel.
// Same upload rules as the employer's own Company page (PNG/JPG/WebP, max 2 MB); storage policy "logos: admin manages".
export function AdminCompanyLogo({ companyId, companyName, logoUrl }: { companyId: string; companyName: string; logoUrl: string | null }) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState<string | null>(logoUrl);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file || busy) return;
    setBusy(true);
    try {
      const url = await uploadLogo(companyId, file);
      await updateCompany(companyId, { logo_url: url });
      setLogo(url);
      toast.success(`Logo updated for ${companyName}`);
      await qc.invalidateQueries({ queryKey: ["admin"] });
      await qc.invalidateQueries({ queryKey: ["public-company"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't upload the logo. Please try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex items-center gap-3">
      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white">
        {logo ? <img src={logo} alt={`${companyName} logo`} width={48} height={48} loading="lazy" decoding="async" className="size-full object-contain p-1" />
          : <span className="text-xs text-muted-foreground">None</span>}
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label={`Upload a logo for ${companyName}`}
        onChange={(e) => void onFile(e.target.files?.[0])} />
      <Button type="button" variant="outline" loading={busy} disabled={busy} onClick={() => input.current?.click()}>
        {logo ? "Change logo" : "Upload logo"}
      </Button>
    </div>
  );
}
